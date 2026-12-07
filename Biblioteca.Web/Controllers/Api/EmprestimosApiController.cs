using Biblioteca.Domain.Enums;
using Biblioteca.Web.Configuration;
using Biblioteca.Web.Constants;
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
[Route("api/v1/emprestimos")]
[Authorize(Roles = "Administrador")]
public sealed class EmprestimosApiController : ControllerBase
{
    private readonly BibliotecaDbContext _context;
    private readonly IEmprestimoAppService _emprestimoAppService;
    private readonly BibliotecaPoliciesOptions _policies;

    public EmprestimosApiController(
        BibliotecaDbContext context,
        IEmprestimoAppService emprestimoAppService,
        IOptions<BibliotecaPoliciesOptions>? policies = null)
    {
        _context = context;
        _emprestimoAppService = emprestimoAppService;
        _policies = policies?.Value ?? new BibliotecaPoliciesOptions();
    }

    [HttpGet]
    [ProducesResponseType(typeof(PagedResultDto<EmprestimoResponseDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResultDto<EmprestimoResponseDto>>> GetPagedAsync(
        [FromQuery] string? filtroStatus = "todos",
        [FromQuery] string? busca = null,
        [FromQuery] DateTime? inicio = null,
        [FromQuery] DateTime? fim = null,
        [FromQuery] int page = 1,
        [FromQuery] int? pageSize = null,
        CancellationToken cancellationToken = default)
    {
        var effectivePage = page < 1 ? 1 : page;
        var effectivePageSize = Math.Clamp(pageSize ?? _policies.TamanhoPaginaPadrao, 1, _policies.MaximoTamanhoPagina);
        var hoje = DateTime.Today;

        var query = _context.Emprestimos.AsNoTracking().AsQueryable();

        var statusNorm = filtroStatus?.Trim().ToLowerInvariant();
        if (statusNorm == "ativos")
            query = query.Where(e => e.DataDevolucao == null && e.DataPrevistaDevolucao >= hoje);
        else if (statusNorm == "atrasados")
            query = query.Where(e => e.DataDevolucao == null && e.DataPrevistaDevolucao < hoje);
        else if (statusNorm == "devolvidos")
            query = query.Where(e => e.DataDevolucao != null);

        if (inicio.HasValue)
            query = query.Where(e => e.DataEmprestimo >= inicio.Value.Date);

        if (fim.HasValue)
            query = query.Where(e => e.DataEmprestimo < fim.Value.Date.AddDays(1));

        if (!string.IsNullOrWhiteSpace(busca))
        {
            var termo = busca.Trim();
            query = query.Where(e =>
                e.Livro.Titulo.Contains(termo) ||
                e.Usuario.Nome.Contains(termo) ||
                (e.Exemplar != null && e.Exemplar.CodigoPatrimonial.Contains(termo)));
        }

        var totalItems = await query.CountAsync(cancellationToken);
        var totalPages = totalItems == 0 ? 1 : (int)Math.Ceiling(totalItems / (double)effectivePageSize);

        var items = await query
            .OrderByDescending(e => e.Id)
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

    [HttpGet("{id:int}")]
    [ProducesResponseType(typeof(EmprestimoResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<EmprestimoResponseDto>> GetByIdAsync(int id, CancellationToken cancellationToken = default)
    {
        var hoje = DateTime.Today;
        var emprestimo = await _context.Emprestimos
            .AsNoTracking()
            .Where(e => e.Id == id)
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
            .FirstOrDefaultAsync(cancellationToken);

        if (emprestimo is null)
            return NotFound(new ProblemDetails { Title = "Empréstimo não encontrado.", Detail = Messages.ErroEmprestimoNaoEncontrado, Status = StatusCodes.Status404NotFound });

        return Ok(emprestimo);
    }

    [HttpPost]
    [ProducesResponseType(typeof(EmprestimoResponseDto), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public ActionResult<EmprestimoResponseDto> Create([FromBody] EmprestimoCreateRequestDto request)
    {
        if (!request.ExemplarId.HasValue && !request.LivroId.HasValue)
        {
            return BadRequest(new ProblemDetails
            {
                Title = "Dados inválidos.",
                Detail = "Informe LivroId ou ExemplarId para registrar o empréstimo.",
                Status = StatusCodes.Status400BadRequest
            });
        }

        try
        {
            var dataPrevista = request.DataPrevistaDevolucao ?? DateTime.Today.AddDays(_policies.PrazoEmprestimoPadraoDias);
            var emprestimo = request.ExemplarId.HasValue
                ? _emprestimoAppService.RealizarPorExemplar(request.ExemplarId.Value, request.UsuarioId, dataPrevista)
                : _emprestimoAppService.Realizar(request.LivroId!.Value, request.UsuarioId, dataPrevista);

            var response = new EmprestimoResponseDto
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
                DataDevolucao = emprestimo.DataDevolucao,
                Status = emprestimo.Status,
                QuantidadeRenovacoes = emprestimo.QuantidadeRenovacoes
            };

            return CreatedAtAction(nameof(GetByIdAsync), new { id = emprestimo.Id }, response);
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new ProblemDetails { Title = "Dados inválidos.", Detail = ex.Message, Status = StatusCodes.Status400BadRequest });
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(new ProblemDetails { Title = "Não foi possível registrar o empréstimo.", Detail = ex.Message, Status = StatusCodes.Status409Conflict });
        }
    }

    [HttpPost("{id:int}/devolucao")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public IActionResult Devolver(int id)
    {
        try
        {
            _emprestimoAppService.Devolver(id);
            return NoContent();
        }
        catch (InvalidOperationException ex) when (ex.Message == Messages.ErroEmprestimoNaoEncontrado)
        {
            return NotFound(new ProblemDetails { Title = "Empréstimo não encontrado.", Detail = ex.Message, Status = StatusCodes.Status404NotFound });
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(new ProblemDetails { Title = "Não foi possível registrar a devolução.", Detail = ex.Message, Status = StatusCodes.Status409Conflict });
        }
    }

    [HttpPost("{id:int}/renovacao")]
    [ProducesResponseType(typeof(RenovacaoResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public ActionResult<RenovacaoResponseDto> Renovar(int id)
    {
        try
        {
            var renovacao = _emprestimoAppService.Renovar(
                id,
                User.Identity?.Name ?? "admin",
                isAdmin: true);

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
        catch (InvalidOperationException ex) when (ex.Message == Messages.ErroEmprestimoNaoEncontrado)
        {
            return NotFound(new ProblemDetails { Title = "Empréstimo não encontrado.", Detail = ex.Message, Status = StatusCodes.Status404NotFound });
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(new ProblemDetails { Title = "Não foi possível renovar o empréstimo.", Detail = ex.Message, Status = StatusCodes.Status409Conflict });
        }
    }
}
