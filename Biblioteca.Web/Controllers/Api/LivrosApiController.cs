using Biblioteca.Domain.Entities;
using Biblioteca.Domain.Enums;
using Biblioteca.Web.Configuration;
using Biblioteca.Web.Constants;
using Biblioteca.Web.Data;
using Biblioteca.Web.Dtos.Common;
using Biblioteca.Web.Dtos.Livros;
using Biblioteca.Web.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Biblioteca.Web.Controllers.Api;

[ApiController]
[AutoValidateAntiforgeryToken]
[Route("api/v1/livros")]
public sealed class LivrosApiController : ControllerBase
{
    private readonly BibliotecaDbContext _context;
    private readonly ILivroAppService _livroAppService;
    private readonly BibliotecaPoliciesOptions _policies;

    public LivrosApiController(
        BibliotecaDbContext context,
        ILivroAppService livroAppService,
        IOptions<BibliotecaPoliciesOptions>? policies = null)
    {
        _context = context;
        _livroAppService = livroAppService;
        _policies = policies?.Value ?? new BibliotecaPoliciesOptions();
    }

    [HttpGet]
    [AllowAnonymous]
    [ProducesResponseType(typeof(IReadOnlyList<LivroResponseDto>), StatusCodes.Status200OK)]
    public ActionResult<IReadOnlyList<LivroResponseDto>> GetAll()
    {
        var livros = _context.Livros
            .AsNoTracking()
            .OrderBy(l => l.Id)
            .Select(l => new LivroResponseDto
            {
                Id = l.Id,
                Titulo = l.Titulo,
                Subtitulo = l.Subtitulo,
                Autor = l.Autor,
                Editora = l.Editora,
                Edicao = l.Edicao,
                Isbn10 = l.Isbn10,
                Isbn13 = l.Isbn13,
                Sinopse = l.Sinopse,
                Idioma = l.Idioma,
                CapaUrl = string.IsNullOrWhiteSpace(l.CapaUrl) ? Livro.CapaPadraoUrl : l.CapaUrl,
                DataPublicacao = l.DataPublicacao,
                NumeroPaginas = l.NumeroPaginas,
                Disponivel = l.Disponivel,
                DataCadastroUtc = l.DataCadastroUtc,
                TotalExemplares = l.Exemplares.Count,
                ExemplaresDisponiveis = l.Exemplares.Count(e => e.Status == StatusExemplar.Disponivel),
                Categorias = l.LivroCategorias.Select(lc => lc.Categoria.Nome).OrderBy(n => n).ToList()
            })
            .ToList();

        return Ok(livros);
    }

    [HttpGet("paginado")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(PagedResultDto<LivroResponseDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResultDto<LivroResponseDto>>> GetPagedAsync(
        [FromQuery] string? busca = null,
        [FromQuery] int? categoriaId = null,
        [FromQuery] bool? disponivel = null,
        [FromQuery] string? ordenarPor = "titulo",
        [FromQuery] string? direcao = "asc",
        [FromQuery] int page = 1,
        [FromQuery] int? pageSize = null,
        CancellationToken cancellationToken = default)
    {
        var effectivePage = page < 1 ? 1 : page;
        var effectivePageSize = Math.Clamp(
            pageSize ?? _policies.TamanhoPaginaPadrao,
            1,
            _policies.MaximoTamanhoPagina);

        var query = _context.Livros.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(busca))
        {
            var termo = busca.Trim();
            var termoIsbn = termo.Replace("-", string.Empty).Replace(" ", string.Empty).ToUpperInvariant();
            query = query.Where(l =>
                l.Titulo.Contains(termo) ||
                l.Autor.Contains(termo) ||
                l.Editora.Contains(termo) ||
                (l.Isbn10 != null && l.Isbn10.Contains(termoIsbn)) ||
                (l.Isbn13 != null && l.Isbn13.Contains(termoIsbn)));
        }

        if (categoriaId.HasValue)
            query = query.Where(l => l.LivroCategorias.Any(lc => lc.CategoriaId == categoriaId.Value));

        if (disponivel.HasValue)
            query = query.Where(l => l.Disponivel == disponivel.Value);

        var desc = string.Equals(direcao, "desc", StringComparison.OrdinalIgnoreCase);
        query = (ordenarPor?.Trim().ToLowerInvariant()) switch
        {
            "autor" => desc ? query.OrderByDescending(l => l.Autor).ThenBy(l => l.Id) : query.OrderBy(l => l.Autor).ThenBy(l => l.Id),
            "datapublicacao" => desc ? query.OrderByDescending(l => l.DataPublicacao).ThenBy(l => l.Id) : query.OrderBy(l => l.DataPublicacao).ThenBy(l => l.Id),
            "id" => desc ? query.OrderByDescending(l => l.Id) : query.OrderBy(l => l.Id),
            _ => desc ? query.OrderByDescending(l => l.Titulo).ThenBy(l => l.Id) : query.OrderBy(l => l.Titulo).ThenBy(l => l.Id)
        };

        var totalItems = await query.CountAsync(cancellationToken);
        var totalPages = totalItems == 0 ? 1 : (int)Math.Ceiling(totalItems / (double)effectivePageSize);

        var items = await query
            .Skip((effectivePage - 1) * effectivePageSize)
            .Take(effectivePageSize)
            .Select(l => new LivroResponseDto
            {
                Id = l.Id,
                Titulo = l.Titulo,
                Subtitulo = l.Subtitulo,
                Autor = l.Autor,
                Editora = l.Editora,
                Edicao = l.Edicao,
                Isbn10 = l.Isbn10,
                Isbn13 = l.Isbn13,
                Sinopse = l.Sinopse,
                Idioma = l.Idioma,
                CapaUrl = string.IsNullOrWhiteSpace(l.CapaUrl) ? Livro.CapaPadraoUrl : l.CapaUrl,
                DataPublicacao = l.DataPublicacao,
                NumeroPaginas = l.NumeroPaginas,
                Disponivel = l.Disponivel,
                DataCadastroUtc = l.DataCadastroUtc,
                TotalExemplares = l.Exemplares.Count,
                ExemplaresDisponiveis = l.Exemplares.Count(e => e.Status == StatusExemplar.Disponivel),
                Categorias = l.LivroCategorias.Select(lc => lc.Categoria.Nome).OrderBy(n => n).ToList()
            })
            .ToListAsync(cancellationToken);

        return Ok(new PagedResultDto<LivroResponseDto>
        {
            Items = items,
            Page = effectivePage,
            PageSize = effectivePageSize,
            TotalItems = totalItems,
            TotalPages = totalPages
        });
    }

    [HttpGet("{id:int}")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(LivroResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public ActionResult<LivroResponseDto> GetById(int id)
    {
        var livro = _context.Livros
            .AsNoTracking()
            .Include(l => l.Exemplares)
            .Include(l => l.LivroCategorias)
                .ThenInclude(lc => lc.Categoria)
            .FirstOrDefault(l => l.Id == id);

        if (livro is null)
        {
            return NotFound(new ProblemDetails
            {
                Title = "Livro não encontrado.",
                Detail = Messages.ErroLivroNaoEncontrado,
                Status = StatusCodes.Status404NotFound
            });
        }

        return Ok(MapearParaResponse(livro));
    }

    [HttpPost]
    [Authorize(Roles = "Administrador")]
    [ProducesResponseType(typeof(LivroResponseDto), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public ActionResult<LivroResponseDto> Create([FromBody] LivroRequestDto request)
    {
        try
        {
            var possuiMetadados =
                request.Subtitulo is not null ||
                request.Isbn10 is not null ||
                request.Isbn13 is not null ||
                request.Sinopse is not null ||
                request.Idioma is not null ||
                request.CapaUrl is not null ||
                request.CategoriaIds is not null;

            var livro = possuiMetadados
                ? _livroAppService.Criar(
                    request.Titulo,
                    request.Autor,
                    request.Editora,
                    request.Edicao,
                    request.DataPublicacao,
                    request.NumeroPaginas,
                    request.Subtitulo,
                    request.Isbn10,
                    request.Isbn13,
                    request.Sinopse,
                    request.Idioma,
                    request.CapaUrl,
                    request.CategoriaIds)
                : _livroAppService.Criar(
                    request.Titulo,
                    request.Autor,
                    request.Editora,
                    request.Edicao,
                    request.DataPublicacao,
                    request.NumeroPaginas);

            var response = MapearParaResponse(livro);

            return CreatedAtAction(
                nameof(GetById),
                new { id = livro.Id },
                response);
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new ProblemDetails
            {
                Title = "Dados inválidos.",
                Detail = ex.Message,
                Status = StatusCodes.Status400BadRequest
            });
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(new ProblemDetails
            {
                Title = "Conflito ao cadastrar livro.",
                Detail = ex.Message,
                Status = StatusCodes.Status409Conflict
            });
        }
    }

    [HttpPut("{id:int}")]
    [Authorize(Roles = "Administrador")]
    [ProducesResponseType(typeof(LivroResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public ActionResult<LivroResponseDto> Update(int id, [FromBody] LivroRequestDto request)
    {
        try
        {
            var possuiMetadados =
                request.Subtitulo is not null ||
                request.Isbn10 is not null ||
                request.Isbn13 is not null ||
                request.Sinopse is not null ||
                request.Idioma is not null ||
                request.CapaUrl is not null ||
                request.CategoriaIds is not null;

            var livro = possuiMetadados
                ? _livroAppService.Atualizar(
                    id,
                    request.Titulo,
                    request.Autor,
                    request.Editora,
                    request.Edicao,
                    request.DataPublicacao,
                    request.NumeroPaginas,
                    request.Subtitulo,
                    request.Isbn10,
                    request.Isbn13,
                    request.Sinopse,
                    request.Idioma,
                    request.CapaUrl,
                    request.CategoriaIds)
                : _livroAppService.Atualizar(
                    id,
                    request.Titulo,
                    request.Autor,
                    request.Editora,
                    request.Edicao,
                    request.DataPublicacao,
                    request.NumeroPaginas);

            return Ok(MapearParaResponse(livro));
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new ProblemDetails
            {
                Title = "Dados inválidos.",
                Detail = ex.Message,
                Status = StatusCodes.Status400BadRequest
            });
        }
        catch (InvalidOperationException ex) when (ex.Message == Messages.ErroLivroNaoEncontrado)
        {
            return NotFound(new ProblemDetails
            {
                Title = "Livro não encontrado.",
                Detail = ex.Message,
                Status = StatusCodes.Status404NotFound
            });
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(new ProblemDetails
            {
                Title = "Conflito ao atualizar livro.",
                Detail = ex.Message,
                Status = StatusCodes.Status409Conflict
            });
        }
    }

    [HttpDelete("{id:int}")]
    [Authorize(Roles = "Administrador")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public IActionResult Delete(int id)
    {
        try
        {
            _livroAppService.Remover(id);
            return NoContent();
        }
        catch (InvalidOperationException ex) when (ex.Message == Messages.ErroLivroNaoEncontrado)
        {
            return NotFound(new ProblemDetails
            {
                Title = "Livro não encontrado.",
                Detail = ex.Message,
                Status = StatusCodes.Status404NotFound
            });
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(new ProblemDetails
            {
                Title = "Não foi possível excluir o livro.",
                Detail = ex.Message,
                Status = StatusCodes.Status409Conflict
            });
        }
    }

    private static LivroResponseDto MapearParaResponse(Livro livro)
    {
        return new LivroResponseDto
        {
            Id = livro.Id,
            Titulo = livro.Titulo,
            Subtitulo = livro.Subtitulo,
            Autor = livro.Autor,
            Editora = livro.Editora,
            Edicao = livro.Edicao,
            Isbn10 = livro.Isbn10,
            Isbn13 = livro.Isbn13,
            Sinopse = livro.Sinopse,
            Idioma = livro.Idioma,
            CapaUrl = livro.CapaUrlEfetiva,
            DataPublicacao = livro.DataPublicacao,
            NumeroPaginas = livro.NumeroPaginas,
            Disponivel = livro.Disponivel,
            DataCadastroUtc = livro.DataCadastroUtc,
            TotalExemplares = livro.Exemplares?.Count ?? 0,
            ExemplaresDisponiveis = livro.Exemplares?.Count(e => e.Status == StatusExemplar.Disponivel) ?? 0,
            Categorias = livro.LivroCategorias?
                .Where(lc => lc.Categoria is not null)
                .Select(lc => lc.Categoria.Nome)
                .OrderBy(n => n)
                .ToList() ?? new List<string>()
        };
    }
}
