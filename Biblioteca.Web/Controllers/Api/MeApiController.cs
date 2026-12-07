using System.Security.Claims;
using Biblioteca.Domain.Enums;
using Biblioteca.Web.Configuration;
using Biblioteca.Web.Data;
using Biblioteca.Web.Dtos.Circulacao;
using Biblioteca.Web.Dtos.Common;
using Biblioteca.Web.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Biblioteca.Web.Controllers.Api;

[ApiController]
[AutoValidateAntiforgeryToken]
[Route("api/v1/me")]
[Authorize(Roles = "Leitor")]
public sealed class MeApiController : ControllerBase
{
    private readonly BibliotecaDbContext _context;
    private readonly IEmprestimoAppService _emprestimoAppService;
    private readonly IReservaAppService _reservaAppService;
    private readonly BibliotecaPoliciesOptions _policies;

    public MeApiController(
        BibliotecaDbContext context,
        IEmprestimoAppService emprestimoAppService,
        IReservaAppService reservaAppService,
        IOptions<BibliotecaPoliciesOptions>? policies = null)
    {
        _context = context;
        _emprestimoAppService = emprestimoAppService;
        _reservaAppService = reservaAppService;
        _policies = policies?.Value ?? new BibliotecaPoliciesOptions();
    }

    [HttpGet("perfil")]
    [ProducesResponseType(typeof(LeitorPerfilResponseDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<LeitorPerfilResponseDto>> GetPerfilAsync(CancellationToken cancellationToken = default)
    {
        if (!TryGetUsuarioId(out var usuarioId))
            return Forbid();

        var hoje = DateTime.Today;
        var perfil = await _context.Usuarios
            .AsNoTracking()
            .Where(u => u.Id == usuarioId)
            .Select(u => new LeitorPerfilResponseDto
            {
                UsuarioId = u.Id,
                Nome = u.Nome,
                Email = u.Email,
                UltimoLoginUtc = _context.LeitorAccounts
                    .Where(a => a.UsuarioId == u.Id)
                    .Select(a => a.LastLoginAtUtc)
                    .FirstOrDefault(),
                EmprestimosAtivos = _context.Emprestimos.Count(e => e.UsuarioId == u.Id && e.DataDevolucao == null),
                EmprestimosAtrasados = _context.Emprestimos.Count(e => e.UsuarioId == u.Id && e.DataDevolucao == null && e.DataPrevistaDevolucao < hoje),
                ReservasAtivas = _context.Reservas.Count(r => r.UsuarioId == u.Id && (r.Status == StatusReserva.Pendente || r.Status == StatusReserva.DisponivelParaRetirada))
            })
            .FirstOrDefaultAsync(cancellationToken);

        if (perfil is null)
            return NotFound();

        return Ok(perfil);
    }

    [HttpGet("emprestimos")]
    [ProducesResponseType(typeof(PagedResultDto<EmprestimoResponseDto>), StatusCodes.Status200OK)]
    public Task<ActionResult<PagedResultDto<EmprestimoResponseDto>>> GetEmprestimosAtivosAsync(
        [FromQuery] int page = 1,
        [FromQuery] int? pageSize = null,
        CancellationToken cancellationToken = default)
        => ConsultarEmprestimosDoLeitorAsync(somenteAtivos: true, page, pageSize, cancellationToken);

    [HttpGet("historico")]
    [ProducesResponseType(typeof(PagedResultDto<EmprestimoResponseDto>), StatusCodes.Status200OK)]
    public Task<ActionResult<PagedResultDto<EmprestimoResponseDto>>> GetHistoricoAsync(
        [FromQuery] int page = 1,
        [FromQuery] int? pageSize = null,
        CancellationToken cancellationToken = default)
        => ConsultarEmprestimosDoLeitorAsync(somenteAtivos: false, page, pageSize, cancellationToken);

    [HttpGet("reservas")]
    [ProducesResponseType(typeof(PagedResultDto<ReservaResponseDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResultDto<ReservaResponseDto>>> GetReservasAsync(
        [FromQuery] int page = 1,
        [FromQuery] int? pageSize = null,
        CancellationToken cancellationToken = default)
    {
        if (!TryGetUsuarioId(out var usuarioId))
            return Forbid();

        var effectivePage = page < 1 ? 1 : page;
        var effectivePageSize = Math.Clamp(pageSize ?? _policies.TamanhoPaginaPadrao, 1, _policies.MaximoTamanhoPagina);

        var query = _context.Reservas
            .AsNoTracking()
            .Where(r => r.UsuarioId == usuarioId);

        var totalItems = await query.CountAsync(cancellationToken);
        var totalPages = totalItems == 0 ? 1 : (int)Math.Ceiling(totalItems / (double)effectivePageSize);

        var items = await query
            .OrderByDescending(r => r.DataCriacaoUtc)
            .ThenByDescending(r => r.Id)
            .Skip((effectivePage - 1) * effectivePageSize)
            .Take(effectivePageSize)
            .Select(r => new ReservaResponseDto
            {
                Id = r.Id,
                LivroId = r.LivroId,
                TituloLivro = r.Livro.Titulo,
                UsuarioId = r.UsuarioId,
                NomeUsuario = r.Usuario.Nome,
                ExemplarId = r.ExemplarId,
                CodigoPatrimonial = r.Exemplar != null ? r.Exemplar.CodigoPatrimonial : null,
                Status = r.Status,
                DataCriacaoUtc = r.DataCriacaoUtc,
                DataDisponibilizacaoUtc = r.DataDisponibilizacaoUtc,
                DataExpiracaoRetiradaUtc = r.DataExpiracaoRetiradaUtc,
                DataConclusaoUtc = r.DataConclusaoUtc
            })
            .ToListAsync(cancellationToken);

        return Ok(new PagedResultDto<ReservaResponseDto>
        {
            Items = items,
            Page = effectivePage,
            PageSize = effectivePageSize,
            TotalItems = totalItems,
            TotalPages = totalPages
        });
    }

    [HttpPost("emprestimos/{id:int}/renovacao")]
    [ProducesResponseType(typeof(RenovacaoResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public ActionResult<RenovacaoResponseDto> RenovarMeuEmprestimo(int id)
    {
        if (!TryGetUsuarioId(out var usuarioId))
            return Forbid();

        try
        {
            var renovacao = _emprestimoAppService.Renovar(
                id,
                User.Identity?.Name ?? $"leitor:{usuarioId}",
                isAdmin: false,
                usuarioIdAutenticado: usuarioId);

            return Ok(new RenovacaoResponseDto
            {
                Id = renovacao.Id,
                EmprestimoId = renovacao.EmprestimoId,
                DataRenovacaoUtc = renovacao.DataRenovacaoUtc,
                DataPrevistaAnterior = renovacao.DataPrevistaAnterior,
                NovaDataPrevista = renovacao.NovaDataPrevista,
                RealizadoPor = renovacao.RealizadoPor
            });
        }
        catch (UnauthorizedAccessException)
        {
            return Forbid();
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(new ProblemDetails { Title = "Não foi possível renovar o empréstimo.", Detail = ex.Message, Status = StatusCodes.Status409Conflict });
        }
    }

    [HttpPost("reservas/{id:int}/cancelar")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public IActionResult CancelarMinhaReserva(int id)
    {
        if (!TryGetUsuarioId(out var usuarioId))
            return Forbid();

        try
        {
            _reservaAppService.Cancelar(id, usuarioId, isAdmin: false);
            return NoContent();
        }
        catch (UnauthorizedAccessException)
        {
            return Forbid();
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(new ProblemDetails { Title = "Não foi possível cancelar a reserva.", Detail = ex.Message, Status = StatusCodes.Status409Conflict });
        }
    }

    private async Task<ActionResult<PagedResultDto<EmprestimoResponseDto>>> ConsultarEmprestimosDoLeitorAsync(
        bool somenteAtivos,
        int page,
        int? pageSize,
        CancellationToken cancellationToken)
    {
        if (!TryGetUsuarioId(out var usuarioId))
            return Forbid();

        var effectivePage = page < 1 ? 1 : page;
        var effectivePageSize = Math.Clamp(pageSize ?? _policies.TamanhoPaginaPadrao, 1, _policies.MaximoTamanhoPagina);
        var hoje = DateTime.Today;

        var query = _context.Emprestimos
            .AsNoTracking()
            .Where(e => e.UsuarioId == usuarioId);

        if (somenteAtivos)
            query = query.Where(e => e.DataDevolucao == null);

        var totalItems = await query.CountAsync(cancellationToken);
        var totalPages = totalItems == 0 ? 1 : (int)Math.Ceiling(totalItems / (double)effectivePageSize);

        var items = await query
            .OrderByDescending(e => e.DataEmprestimo)
            .ThenByDescending(e => e.Id)
            .Skip((effectivePage - 1) * effectivePageSize)
            .Take(effectivePageSize)
            .Select(e => new EmprestimoResponseDto
            {
                Id = e.Id,
                LivroId = e.LivroId,
                TituloLivro = e.Livro.Titulo,
                ExemplarId = e.ExemplarId,
                CodigoPatrimonial = e.Exemplar != null ? e.Exemplar.CodigoPatrimonial : null,
                UsuarioId = e.UsuarioId,
                NomeUsuario = e.Usuario.Nome,
                DataEmprestimo = e.DataEmprestimo,
                DataPrevistaDevolucao = e.DataPrevistaDevolucao,
                DataDevolucao = e.DataDevolucao,
                Status = e.DataDevolucao != null
                    ? (e.DataDevolucao.Value.Date > e.DataPrevistaDevolucao.Date ? StatusEmprestimo.DevolvidoComAtraso : StatusEmprestimo.Devolvido)
                    : (hoje > e.DataPrevistaDevolucao.Date ? StatusEmprestimo.Atrasado : StatusEmprestimo.Ativo),
                QuantidadeRenovacoes = e.QuantidadeRenovacoes
            })
            .ToListAsync(cancellationToken);

        return Ok(new PagedResultDto<EmprestimoResponseDto>
        {
            Items = items,
            Page = effectivePage,
            PageSize = effectivePageSize,
            TotalItems = totalItems,
            TotalPages = totalPages
        });
    }

    private bool TryGetUsuarioId(out int usuarioId)
    {
        return int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out usuarioId) && usuarioId > 0;
    }
}
