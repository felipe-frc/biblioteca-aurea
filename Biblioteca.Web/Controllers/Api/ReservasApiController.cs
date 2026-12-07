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
[Route("api/v1/reservas")]
[Authorize(Roles = "Administrador,Leitor")]
public sealed class ReservasApiController : ControllerBase
{
    private readonly BibliotecaDbContext _context;
    private readonly IReservaAppService _reservaAppService;
    private readonly BibliotecaPoliciesOptions _policies;

    public ReservasApiController(
        BibliotecaDbContext context,
        IReservaAppService reservaAppService,
        IOptions<BibliotecaPoliciesOptions>? policies = null)
    {
        _context = context;
        _reservaAppService = reservaAppService;
        _policies = policies?.Value ?? new BibliotecaPoliciesOptions();
    }

    [HttpGet]
    [ProducesResponseType(typeof(PagedResultDto<ReservaResponseDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResultDto<ReservaResponseDto>>> GetPagedAsync(
        [FromQuery] StatusReserva? status = null,
        [FromQuery] int? livroId = null,
        [FromQuery] int page = 1,
        [FromQuery] int? pageSize = null,
        CancellationToken cancellationToken = default)
    {
        var effectivePage = page < 1 ? 1 : page;
        var effectivePageSize = Math.Clamp(pageSize ?? _policies.TamanhoPaginaPadrao, 1, _policies.MaximoTamanhoPagina);

        var query = _context.Reservas.AsNoTracking().AsQueryable();

        if (!User.IsInRole("Administrador"))
        {
            if (!TryGetUsuarioIdAutenticado(out var leitorId))
                return Forbid();

            query = query.Where(r => r.UsuarioId == leitorId);
        }

        if (status.HasValue)
            query = query.Where(r => r.Status == status.Value);

        if (livroId.HasValue)
            query = query.Where(r => r.LivroId == livroId.Value);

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

    [HttpPost]
    [ProducesResponseType(typeof(ReservaResponseDto), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public ActionResult<ReservaResponseDto> Create([FromBody] ReservaCreateRequestDto request)
    {
        int usuarioIdAlvo;
        if (User.IsInRole("Administrador"))
        {
            if (!request.UsuarioId.HasValue || request.UsuarioId.Value <= 0)
            {
                return BadRequest(new ProblemDetails
                {
                    Title = "Dados inválidos.",
                    Detail = "Informe UsuarioId para registrar reserva administrativa.",
                    Status = StatusCodes.Status400BadRequest
                });
            }
            usuarioIdAlvo = request.UsuarioId.Value;
        }
        else
        {
            if (!TryGetUsuarioIdAutenticado(out usuarioIdAlvo))
                return Forbid();
        }

        try
        {
            var reserva = _reservaAppService.Criar(request.LivroId, usuarioIdAlvo);
            return Created($"/api/v1/reservas/{reserva.Id}", new ReservaResponseDto
            {
                Id = reserva.Id,
                LivroId = reserva.LivroId,
                UsuarioId = reserva.UsuarioId,
                ExemplarId = reserva.ExemplarId,
                Status = reserva.Status,
                DataCriacaoUtc = reserva.DataCriacaoUtc,
                DataDisponibilizacaoUtc = reserva.DataDisponibilizacaoUtc,
                DataExpiracaoRetiradaUtc = reserva.DataExpiracaoRetiradaUtc
            });
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(new ProblemDetails { Title = "Não foi possível criar a reserva.", Detail = ex.Message, Status = StatusCodes.Status409Conflict });
        }
    }

    [HttpPost("{id:int}/cancelar")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public IActionResult Cancelar(int id)
    {
        var isAdmin = User.IsInRole("Administrador");
        int? usuarioId = TryGetUsuarioIdAutenticado(out var parsed) ? parsed : null;

        try
        {
            _reservaAppService.Cancelar(id, usuarioId, isAdmin);
            return NoContent();
        }
        catch (UnauthorizedAccessException)
        {
            return Forbid();
        }
        catch (InvalidOperationException ex) when (ex.Message.Contains("não encontrada", StringComparison.OrdinalIgnoreCase))
        {
            return NotFound(new ProblemDetails { Title = "Reserva não encontrada.", Detail = ex.Message, Status = StatusCodes.Status404NotFound });
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(new ProblemDetails { Title = "Não foi possível cancelar a reserva.", Detail = ex.Message, Status = StatusCodes.Status409Conflict });
        }
    }

    [HttpPost("{id:int}/atender")]
    [Authorize(Roles = "Administrador")]
    [ProducesResponseType(typeof(EmprestimoResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public ActionResult<EmprestimoResponseDto> Atender(int id, [FromBody] ReservaAtenderRequestDto? request = null)
    {
        try
        {
            var emprestimo = _reservaAppService.Atender(id, request?.DataPrevistaDevolucao);
            return Ok(new EmprestimoResponseDto
            {
                Id = emprestimo.Id,
                LivroId = emprestimo.LivroId,
                TituloLivro = emprestimo.Livro?.Titulo ?? string.Empty,
                ExemplarId = emprestimo.ExemplarId,
                CodigoPatrimonial = emprestimo.Exemplar?.CodigoPatrimonial,
                UsuarioId = emprestimo.UsuarioId,
                NomeUsuario = emprestimo.Usuario?.Nome ?? string.Empty,
                DataEmprestimo = emprestimo.DataEmprestimo,
                DataPrevistaDevolucao = emprestimo.DataPrevistaDevolucao,
                Status = emprestimo.Status,
                QuantidadeRenovacoes = emprestimo.QuantidadeRenovacoes
            });
        }
        catch (InvalidOperationException ex) when (ex.Message.Contains("não encontrada", StringComparison.OrdinalIgnoreCase))
        {
            return NotFound(new ProblemDetails { Title = "Reserva não encontrada.", Detail = ex.Message, Status = StatusCodes.Status404NotFound });
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(new ProblemDetails { Title = "Não foi possível atender a reserva.", Detail = ex.Message, Status = StatusCodes.Status409Conflict });
        }
    }

    [HttpPost("processar-expiracoes")]
    [Authorize(Roles = "Administrador")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public IActionResult ProcessarExpiracoes()
    {
        var total = _reservaAppService.ProcessarExpiracoes();
        return Ok(new { reservasExpiradas = total });
    }

    private bool TryGetUsuarioIdAutenticado(out int usuarioId)
    {
        return int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out usuarioId) && usuarioId > 0;
    }
}
