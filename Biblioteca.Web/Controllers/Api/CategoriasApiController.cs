using Biblioteca.Web.Data;
using Biblioteca.Web.Dtos.Catalogo;
using Biblioteca.Web.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Biblioteca.Web.Controllers.Api;

[ApiController]
[AutoValidateAntiforgeryToken]
[Route("api/v1/categorias")]
public sealed class CategoriasApiController : ControllerBase
{
    private readonly BibliotecaDbContext _context;
    private readonly ICategoriaAppService _categoriaAppService;

    public CategoriasApiController(
        BibliotecaDbContext context,
        ICategoriaAppService categoriaAppService)
    {
        _context = context;
        _categoriaAppService = categoriaAppService;
    }

    [HttpGet]
    [AllowAnonymous]
    [ProducesResponseType(typeof(IReadOnlyList<CategoriaResponseDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<CategoriaResponseDto>>> GetAllAsync(CancellationToken cancellationToken = default)
    {
        var categorias = await _context.Categorias
            .AsNoTracking()
            .OrderBy(c => c.Nome)
            .Select(c => new CategoriaResponseDto
            {
                Id = c.Id,
                Nome = c.Nome,
                Descricao = c.Descricao,
                TotalLivros = c.LivroCategorias.Count,
                DataCadastroUtc = c.DataCadastroUtc
            })
            .ToListAsync(cancellationToken);

        return Ok(categorias);
    }

    [HttpGet("{id:int}")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(CategoriaResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<CategoriaResponseDto>> GetByIdAsync(int id, CancellationToken cancellationToken = default)
    {
        var categoria = await _context.Categorias
            .AsNoTracking()
            .Where(c => c.Id == id)
            .Select(c => new CategoriaResponseDto
            {
                Id = c.Id,
                Nome = c.Nome,
                Descricao = c.Descricao,
                TotalLivros = c.LivroCategorias.Count,
                DataCadastroUtc = c.DataCadastroUtc
            })
            .FirstOrDefaultAsync(cancellationToken);

        if (categoria is null)
            return NotFound(new ProblemDetails { Title = "Categoria não encontrada.", Status = StatusCodes.Status404NotFound });

        return Ok(categoria);
    }

    [HttpPost]
    [Authorize(Roles = "Administrador")]
    [ProducesResponseType(typeof(CategoriaResponseDto), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public ActionResult<CategoriaResponseDto> Create([FromBody] CategoriaRequestDto request)
    {
        try
        {
            var categoria = _categoriaAppService.Criar(request.Nome, request.Descricao);
            var response = new CategoriaResponseDto
            {
                Id = categoria.Id,
                Nome = categoria.Nome,
                Descricao = categoria.Descricao,
                TotalLivros = 0,
                DataCadastroUtc = categoria.DataCadastroUtc
            };

            return CreatedAtAction(nameof(GetByIdAsync), new { id = categoria.Id }, response);
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new ProblemDetails { Title = "Dados inválidos.", Detail = ex.Message, Status = StatusCodes.Status400BadRequest });
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(new ProblemDetails { Title = "Conflito ao criar categoria.", Detail = ex.Message, Status = StatusCodes.Status409Conflict });
        }
    }

    [HttpPut("{id:int}")]
    [Authorize(Roles = "Administrador")]
    [ProducesResponseType(typeof(CategoriaResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public ActionResult<CategoriaResponseDto> Update(int id, [FromBody] CategoriaRequestDto request)
    {
        try
        {
            var categoria = _categoriaAppService.Atualizar(id, request.Nome, request.Descricao);
            return Ok(new CategoriaResponseDto
            {
                Id = categoria.Id,
                Nome = categoria.Nome,
                Descricao = categoria.Descricao,
                DataCadastroUtc = categoria.DataCadastroUtc
            });
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new ProblemDetails { Title = "Dados inválidos.", Detail = ex.Message, Status = StatusCodes.Status400BadRequest });
        }
        catch (InvalidOperationException ex) when (ex.Message.Contains("não encontrada", StringComparison.OrdinalIgnoreCase))
        {
            return NotFound(new ProblemDetails { Title = "Categoria não encontrada.", Detail = ex.Message, Status = StatusCodes.Status404NotFound });
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(new ProblemDetails { Title = "Conflito ao atualizar categoria.", Detail = ex.Message, Status = StatusCodes.Status409Conflict });
        }
    }

    [HttpDelete("{id:int}")]
    [Authorize(Roles = "Administrador")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public IActionResult Delete(int id)
    {
        try
        {
            _categoriaAppService.Remover(id);
            return NoContent();
        }
        catch (InvalidOperationException ex) when (ex.Message.Contains("não encontrada", StringComparison.OrdinalIgnoreCase))
        {
            return NotFound(new ProblemDetails { Title = "Categoria não encontrada.", Detail = ex.Message, Status = StatusCodes.Status404NotFound });
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(new ProblemDetails { Title = "Não foi possível excluir a categoria.", Detail = ex.Message, Status = StatusCodes.Status409Conflict });
        }
    }
}
