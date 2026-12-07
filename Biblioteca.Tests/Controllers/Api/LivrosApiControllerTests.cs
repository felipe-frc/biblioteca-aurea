using Biblioteca.Domain.Entities;
using Biblioteca.Web.Constants;
using Biblioteca.Web.Controllers.Api;
using Biblioteca.Web.Data;
using Biblioteca.Web.Dtos.Livros;
using Biblioteca.Web.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Biblioteca.Tests.Controllers.Api;

public class LivrosApiControllerTests
{
    // =========================================================
    // GET /api/v1/livros
    // =========================================================

    [Fact]
    public void GetAll_SemLivros_DeveRetornarListaVazia()
    {
        using var context = CriarContexto();
        var service = new LivroAppServiceFake();
        var controller = new LivrosApiController(context, service);

        var result = controller.GetAll();

        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var livros = Assert.IsAssignableFrom<IReadOnlyList<LivroResponseDto>>(
            okResult.Value);

        Assert.Empty(livros);
    }

    [Fact]
    public void GetAll_ComLivros_DeveRetornarLivrosOrdenadosPorId()
    {
        using var context = CriarContexto();

        context.Livros.AddRange(
            CriarLivro(
                id: 2,
                titulo: "Entendendo Algoritmos"),
            CriarLivro(
                id: 1,
                titulo: "Clean Code"));

        context.SaveChanges();

        var service = new LivroAppServiceFake();
        var controller = new LivrosApiController(context, service);

        var result = controller.GetAll();

        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var livros = Assert.IsAssignableFrom<IReadOnlyList<LivroResponseDto>>(
            okResult.Value);

        Assert.Equal(2, livros.Count);
        Assert.Equal(1, livros[0].Id);
        Assert.Equal("Clean Code", livros[0].Titulo);
        Assert.Equal(2, livros[1].Id);
        Assert.Equal("Entendendo Algoritmos", livros[1].Titulo);
    }

    // =========================================================
    // GET /api/v1/livros/{id}
    // =========================================================

    [Fact]
    public void GetById_ComLivroExistente_DeveRetornarOk()
    {
        using var context = CriarContexto();

        var livro = CriarLivro(
            id: 1,
            titulo: "Clean Code");

        context.Livros.Add(livro);
        context.SaveChanges();

        var service = new LivroAppServiceFake();
        var controller = new LivrosApiController(context, service);

        var result = controller.GetById(1);

        var okResult = Assert.IsType<OkObjectResult>(result.Result);
        var response = Assert.IsType<LivroResponseDto>(okResult.Value);

        Assert.Equal(1, response.Id);
        Assert.Equal("Clean Code", response.Titulo);
        Assert.Equal("Robert C. Martin", response.Autor);
        Assert.Equal("Alta Books", response.Editora);
        Assert.Equal("1ª edição", response.Edicao);
        Assert.Equal(new DateTime(2008, 8, 1), response.DataPublicacao);
        Assert.Equal(425, response.NumeroPaginas);
        Assert.True(response.Disponivel);
    }

    [Fact]
    public void GetById_ComLivroInexistente_DeveRetornarNotFound()
    {
        using var context = CriarContexto();
        var service = new LivroAppServiceFake();
        var controller = new LivrosApiController(context, service);

        var result = controller.GetById(999);

        var notFoundResult = Assert.IsType<NotFoundObjectResult>(
            result.Result);

        var problem = Assert.IsType<ProblemDetails>(
            notFoundResult.Value);

        Assert.Equal(404, problem.Status);
        Assert.Equal("Livro não encontrado.", problem.Title);
        Assert.Equal(Messages.ErroLivroNaoEncontrado, problem.Detail);
    }

    // =========================================================
    // POST /api/v1/livros
    // =========================================================

    [Fact]
    public void Create_ComDadosValidos_DeveRetornarCreated()
    {
        using var context = CriarContexto();

        var livroCriado = CriarLivro(
            id: 10,
            titulo: "Clean Code");

        var service = new LivroAppServiceFake
        {
            LivroCriado = livroCriado
        };

        var controller = new LivrosApiController(context, service);

        var request = CriarRequest();

        var result = controller.Create(request);

        var createdResult = Assert.IsType<CreatedAtActionResult>(
            result.Result);

        var response = Assert.IsType<LivroResponseDto>(
            createdResult.Value);

        Assert.Equal(nameof(LivrosApiController.GetById),
            createdResult.ActionName);

        Assert.Equal(10, response.Id);
        Assert.Equal("Clean Code", response.Titulo);
    }

    [Fact]
    public void Create_ComErroDeDominio_DeveRetornarBadRequest()
    {
        using var context = CriarContexto();

        var service = new LivroAppServiceFake
        {
            ExcecaoAoCriar = new ArgumentException(
                "O título do livro é obrigatório.")
        };

        var controller = new LivrosApiController(context, service);

        var result = controller.Create(CriarRequest());

        var badRequestResult = Assert.IsType<BadRequestObjectResult>(
            result.Result);

        var problem = Assert.IsType<ProblemDetails>(
            badRequestResult.Value);

        Assert.Equal(400, problem.Status);
        Assert.Equal("Dados inválidos.", problem.Title);
        Assert.Contains(
            "O título do livro é obrigatório.",
            problem.Detail);
    }

    // =========================================================
    // PUT /api/v1/livros/{id}
    // =========================================================

    [Fact]
    public void Update_ComDadosValidos_DeveRetornarOk()
    {
        using var context = CriarContexto();

        var livroAtualizado = CriarLivro(
            id: 1,
            titulo: "Clean Architecture");

        var service = new LivroAppServiceFake
        {
            LivroAtualizado = livroAtualizado
        };

        var controller = new LivrosApiController(context, service);

        var request = CriarRequest(
            titulo: "Clean Architecture");

        var result = controller.Update(1, request);

        var okResult = Assert.IsType<OkObjectResult>(
            result.Result);

        var response = Assert.IsType<LivroResponseDto>(
            okResult.Value);

        Assert.Equal(1, response.Id);
        Assert.Equal("Clean Architecture", response.Titulo);
    }

    [Fact]
    public void Update_ComDadosInvalidos_DeveRetornarBadRequest()
    {
        using var context = CriarContexto();

        var service = new LivroAppServiceFake
        {
            ExcecaoAoAtualizar = new ArgumentException(
                "O autor do livro é obrigatório.")
        };

        var controller = new LivrosApiController(context, service);

        var result = controller.Update(
            1,
            CriarRequest());

        var badRequestResult = Assert.IsType<BadRequestObjectResult>(
            result.Result);

        var problem = Assert.IsType<ProblemDetails>(
            badRequestResult.Value);

        Assert.Equal(400, problem.Status);
        Assert.Equal("Dados inválidos.", problem.Title);
    }

    [Fact]
    public void Update_ComLivroInexistente_DeveRetornarNotFound()
    {
        using var context = CriarContexto();

        var service = new LivroAppServiceFake
        {
            ExcecaoAoAtualizar = new InvalidOperationException(
                Messages.ErroLivroNaoEncontrado)
        };

        var controller = new LivrosApiController(context, service);

        var result = controller.Update(
            999,
            CriarRequest());

        var notFoundResult = Assert.IsType<NotFoundObjectResult>(
            result.Result);

        var problem = Assert.IsType<ProblemDetails>(
            notFoundResult.Value);

        Assert.Equal(404, problem.Status);
        Assert.Equal(Messages.ErroLivroNaoEncontrado, problem.Detail);
    }

    // =========================================================
    // DELETE /api/v1/livros/{id}
    // =========================================================

    [Fact]
    public void Delete_ComLivroExistente_DeveRetornarNoContent()
    {
        using var context = CriarContexto();

        var service = new LivroAppServiceFake();

        var controller = new LivrosApiController(context, service);

        var result = controller.Delete(1);

        Assert.IsType<NoContentResult>(result);
        Assert.Equal(1, service.IdRemovido);
    }

    [Fact]
    public void Delete_ComLivroInexistente_DeveRetornarNotFound()
    {
        using var context = CriarContexto();

        var service = new LivroAppServiceFake
        {
            ExcecaoAoRemover = new InvalidOperationException(
                Messages.ErroLivroNaoEncontrado)
        };

        var controller = new LivrosApiController(context, service);

        var result = controller.Delete(999);

        var notFoundResult = Assert.IsType<NotFoundObjectResult>(
            result);

        var problem = Assert.IsType<ProblemDetails>(
            notFoundResult.Value);

        Assert.Equal(404, problem.Status);
        Assert.Equal(Messages.ErroLivroNaoEncontrado, problem.Detail);
    }

    [Fact]
    public void Delete_ComEmprestimoRelacionado_DeveRetornarConflict()
    {
        using var context = CriarContexto();

        var service = new LivroAppServiceFake
        {
            ExcecaoAoRemover = new InvalidOperationException(
                Messages.ErroLivroComEmprestimo)
        };

        var controller = new LivrosApiController(context, service);

        var result = controller.Delete(1);

        var conflictResult = Assert.IsType<ConflictObjectResult>(
            result);

        var problem = Assert.IsType<ProblemDetails>(
            conflictResult.Value);

        Assert.Equal(409, problem.Status);
        Assert.Equal(
            "Não foi possível excluir o livro.",
            problem.Title);
        Assert.Equal(
            Messages.ErroLivroComEmprestimo,
            problem.Detail);
    }

    // =========================================================
    // Helpers
    // =========================================================

    private static BibliotecaDbContext CriarContexto()
    {
        var options =
            new DbContextOptionsBuilder<BibliotecaDbContext>()
                .UseInMemoryDatabase(Guid.NewGuid().ToString())
                .Options;

        return new BibliotecaDbContext(options);
    }

    private static Livro CriarLivro(
        int id = 1,
        string titulo = "Clean Code")
    {
        return new Livro(
            id,
            titulo,
            "Robert C. Martin",
            "Alta Books",
            "1ª edição",
            new DateTime(2008, 8, 1),
            425);
    }

    private static LivroRequestDto CriarRequest(
        string titulo = "Clean Code")
    {
        return new LivroRequestDto
        {
            Titulo = titulo,
            Autor = "Robert C. Martin",
            Editora = "Alta Books",
            Edicao = "1ª edição",
            DataPublicacao = new DateTime(2008, 8, 1),
            NumeroPaginas = 425
        };
    }

    private sealed class LivroAppServiceFake : ILivroAppService
    {
        public Livro? LivroCriado { get; init; }

        public Livro? LivroAtualizado { get; init; }

        public Exception? ExcecaoAoCriar { get; init; }

        public Exception? ExcecaoAoAtualizar { get; init; }

        public Exception? ExcecaoAoRemover { get; init; }

        public int? IdRemovido { get; private set; }

        public Livro Criar(
            string titulo,
            string autor,
            string editora,
            string edicao,
            DateTime dataPublicacao,
            int numeroPaginas)
        {
            if (ExcecaoAoCriar is not null)
                throw ExcecaoAoCriar;

            return LivroCriado ??
                new Livro(
                    1,
                    titulo,
                    autor,
                    editora,
                    edicao,
                    dataPublicacao,
                    numeroPaginas);
        }

        public Livro Atualizar(
            int id,
            string titulo,
            string autor,
            string editora,
            string edicao,
            DateTime dataPublicacao,
            int numeroPaginas)
        {
            if (ExcecaoAoAtualizar is not null)
                throw ExcecaoAoAtualizar;

            return LivroAtualizado ??
                new Livro(
                    id,
                    titulo,
                    autor,
                    editora,
                    edicao,
                    dataPublicacao,
                    numeroPaginas);
        }

        public Livro Criar(
            string titulo,
            string autor,
            string editora,
            string edicao,
            DateTime dataPublicacao,
            int numeroPaginas,
            string? subtitulo,
            string? isbn10,
            string? isbn13,
            string? sinopse,
            string? idioma,
            string? capaUrl,
            IReadOnlyCollection<int>? categoriaIds)
            => Criar(titulo, autor, editora, edicao, dataPublicacao, numeroPaginas);

        public Livro Atualizar(
            int id,
            string titulo,
            string autor,
            string editora,
            string edicao,
            DateTime dataPublicacao,
            int numeroPaginas,
            string? subtitulo,
            string? isbn10,
            string? isbn13,
            string? sinopse,
            string? idioma,
            string? capaUrl,
            IReadOnlyCollection<int>? categoriaIds)
            => Atualizar(id, titulo, autor, editora, edicao, dataPublicacao, numeroPaginas);

        public void Remover(int id)
        {
            if (ExcecaoAoRemover is not null)
                throw ExcecaoAoRemover;

            IdRemovido = id;
        }
    }
}