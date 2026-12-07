using Biblioteca.Domain.Enums;
using Biblioteca.Web.Configuration;
using Biblioteca.Web.Data;
using Biblioteca.Web.Dtos.Catalogo;
using Biblioteca.Web.Dtos.Common;
using Biblioteca.Web.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Biblioteca.Web.Controllers.Api;

[ApiController]
[AutoValidateAntiforgeryToken]
[Route("api/v1/exemplares")]
[Authorize(Roles = "Administrador")]
public sealed class ExemplaresApiController : ControllerBase
{
    private readonly BibliotecaDbContext _context;
    private readonly IExemplarAppService _exemplarAppService;
    private readonly BibliotecaPoliciesOptions _policies;

    public ExemplaresApiController(
        BibliotecaDbContext context,
        IExemplarAppService exemplarAppService,
        IOptions<BibliotecaPoliciesOptions>? policies = null)
    {
        _context = context;
        _exemplarAppService = exemplarAppService;
        _policies = policies?.Value ?? new BibliotecaPoliciesOptions();
    }

    [HttpGet]
    [ProducesResponseType(typeof(PagedResultDto<ExemplarResponseDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResultDto<ExemplarResponseDto>>> GetPagedAsync(
        [FromQuery] int? livroId = null,
        [FromQuery] StatusExemplar? status = null,
        [FromQuery] string? busca = null,
        [FromQuery] int page = 1,
        [FromQuery] int? pageSize = null,
        CancellationToken cancellationToken = default)
    {
        var effectivePage = page < 1 ? 1 : page;
        var effectivePageSize = Math.Clamp(pageSize ?? _policies.TamanhoPaginaPadrao, 1, _policies.MaximoTamanhoPagina);

        var query = _context.Exemplares.AsNoTracking().AsQueryable();

        if (livroId.HasValue)
            query = query.Where(e => e.LivroId == livroId.Value);

        if (status.HasValue)
            query = query.Where(e => e.Status == status.Value);

        if (!string.IsNullOrWhiteSpace(busca))
        {
            var termo = busca.Trim();
            query = query.Where(e =>
                e.CodigoPatrimonial.Contains(termo) ||
                e.Livro.Titulo.Contains(termo));
        }

        var totalItems = await query.CountAsync(cancellationToken);
        var totalPages = totalItems == 0 ? 1 : (int)Math.Ceiling(totalItems / (double)effectivePageSize);

        var items = await query
            .OrderBy(e => e.Id)
            .Skip((effectivePage - 1) * effectivePageSize)
            .Take(effectivePageSize)
            .Select(e => new ExemplarResponseDto
            {
                Id = e.Id,
                LivroId = e.LivroId,
                TituloLivro = e.Livro.Titulo,
                CodigoPatrimonial = e.CodigoPatrimonial,
                Localizacao = e.Localizacao,
                EstadoConservacao = e.EstadoConservacao,
                Status = e.Status,
                DataCadastroUtc = e.DataCadastroUtc
            })
            .ToListAsync(cancellationToken);

        return Ok(new PagedResultDto<ExemplarResponseDto>
        {
            Items = items,
            Page = effectivePage,
            PageSize = effectivePageSize,
            TotalItems = totalItems,
            TotalPages = totalPages
        });
    }

    [HttpGet("{id:int}")]
    [ProducesResponseType(typeof(ExemplarResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ExemplarResponseDto>> GetByIdAsync(int id, CancellationToken cancellationToken = default)
    {
        var exemplar = await _context.Exemplares
            .AsNoTracking()
            .Where(e => e.Id == id)
            .Select(e => new ExemplarResponseDto
            {
                Id = e.Id,
                LivroId = e.LivroId,
                TituloLivro = e.Livro.Titulo,
                CodigoPatrimonial = e.CodigoPatrimonial,
                Localizacao = e.Localizacao,
                EstadoConservacao = e.EstadoConservacao,
                Status = e.Status,
                DataCadastroUtc = e.DataCadastroUtc
            })
            .FirstOrDefaultAsync(cancellationToken);

        if (exemplar is null)
        {
            return NotFound(new ProblemDetails
            {
                Title = "Exemplar não encontrado.",
                Status = StatusCodes.Status404NotFound
            });
        }

        return Ok(exemplar);
    }

    [HttpPost]
    [ProducesResponseType(typeof(ExemplarResponseDto), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public ActionResult<ExemplarResponseDto> Create([FromBody] ExemplarCreateRequestDto request)
    {
        try
        {
            var exemplar = _exemplarAppService.Criar(
                request.LivroId,
                request.CodigoPatrimonial,
                request.Localizacao,
                request.EstadoConservacao,
                request.StatusInicial);

            var response = new ExemplarResponseDto
            {
                Id = exemplar.Id,
                LivroId = exemplar.LivroId,
                TituloLivro = exemplar.Livro?.Titulo ?? string.Empty,
                CodigoPatrimonial = exemplar.CodigoPatrimonial,
                Localizacao = exemplar.Localizacao,
                EstadoConservacao = exemplar.EstadoConservacao,
                Status = exemplar.Status,
                DataCadastroUtc = exemplar.DataCadastroUtc
            };

            return CreatedAtAction(nameof(GetByIdAsync), new { id = exemplar.Id }, response);
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new ProblemDetails { Title = "Dados inválidos.", Detail = ex.Message, Status = StatusCodes.Status400BadRequest });
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(new ProblemDetails { Title = "Não foi possível cadastrar o exemplar.", Detail = ex.Message, Status = StatusCodes.Status409Conflict });
        }
    }

    [HttpPut("{id:int}")]
    [ProducesResponseType(typeof(ExemplarResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public ActionResult<ExemplarResponseDto> Update(int id, [FromBody] ExemplarUpdateRequestDto request)
    {
        try
        {
            var exemplar = _exemplarAppService.Atualizar(id, request.Localizacao, request.EstadoConservacao);
            return Ok(new ExemplarResponseDto
            {
                Id = exemplar.Id,
                LivroId = exemplar.LivroId,
                CodigoPatrimonial = exemplar.CodigoPatrimonial,
                Localizacao = exemplar.Localizacao,
                EstadoConservacao = exemplar.EstadoConservacao,
                Status = exemplar.Status,
                DataCadastroUtc = exemplar.DataCadastroUtc
            });
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new ProblemDetails { Title = "Dados inválidos.", Detail = ex.Message, Status = StatusCodes.Status400BadRequest });
        }
        catch (InvalidOperationException ex)
        {
            return NotFound(new ProblemDetails { Title = "Exemplar não encontrado.", Detail = ex.Message, Status = StatusCodes.Status404NotFound });
        }
    }

    [HttpPatch("{id:int}/status")]
    [ProducesResponseType(typeof(ExemplarResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public ActionResult<ExemplarResponseDto> UpdateStatus(int id, [FromBody] ExemplarStatusRequestDto request)
    {
        try
        {
            var exemplar = _exemplarAppService.AlterarStatus(id, request.NovoStatus);
            return Ok(new ExemplarResponseDto
            {
                Id = exemplar.Id,
                LivroId = exemplar.LivroId,
                CodigoPatrimonial = exemplar.CodigoPatrimonial,
                Localizacao = exemplar.Localizacao,
                EstadoConservacao = exemplar.EstadoConservacao,
                Status = exemplar.Status,
                DataCadastroUtc = exemplar.DataCadastroUtc
            });
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(new ProblemDetails { Title = "Transição de status inválida.", Detail = ex.Message, Status = StatusCodes.Status409Conflict });
        }
    }
}
