using Biblioteca.Domain.Entities;
using Biblioteca.Web.Constants;
using Biblioteca.Web.Data;
using Biblioteca.Web.Dtos.Livros;
using Biblioteca.Web.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Biblioteca.Web.Controllers.Api;

[ApiController]
[Route("api/v1/livros")]
public sealed class LivrosApiController : ControllerBase
{
    private readonly BibliotecaDbContext _context;
    private readonly ILivroAppService _livroAppService;

    public LivrosApiController(
        BibliotecaDbContext context,
        ILivroAppService livroAppService)
    {
        _context = context;
        _livroAppService = livroAppService;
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
                Autor = l.Autor,
                Editora = l.Editora,
                Edicao = l.Edicao,
                DataPublicacao = l.DataPublicacao,
                NumeroPaginas = l.NumeroPaginas,
                Disponivel = l.Disponivel
            })
            .ToList();

        return Ok(livros);
    }

    [HttpGet("{id:int}")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(LivroResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public ActionResult<LivroResponseDto> GetById(int id)
    {
        var livro = _context.Livros
            .AsNoTracking()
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
    public ActionResult<LivroResponseDto> Create(
        [FromBody] LivroRequestDto request)
    {
        try
        {
            var livro = _livroAppService.Criar(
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
    }

    [HttpPut("{id:int}")]
    [Authorize(Roles = "Administrador")]
    [ProducesResponseType(typeof(LivroResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public ActionResult<LivroResponseDto> Update(
        int id,
        [FromBody] LivroRequestDto request)
    {
        try
        {
            var livro = _livroAppService.Atualizar(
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
        catch (InvalidOperationException ex)
            when (ex.Message == Messages.ErroLivroNaoEncontrado)
        {
            return NotFound(new ProblemDetails
            {
                Title = "Livro não encontrado.",
                Detail = ex.Message,
                Status = StatusCodes.Status404NotFound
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
        catch (InvalidOperationException ex)
            when (ex.Message == Messages.ErroLivroNaoEncontrado)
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
            Autor = livro.Autor,
            Editora = livro.Editora,
            Edicao = livro.Edicao,
            DataPublicacao = livro.DataPublicacao,
            NumeroPaginas = livro.NumeroPaginas,
            Disponivel = livro.Disponivel
        };
    }
}