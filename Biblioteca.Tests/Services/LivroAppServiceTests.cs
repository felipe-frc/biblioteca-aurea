using Biblioteca.Domain.Entities;
using Biblioteca.Web.Constants;
using Biblioteca.Web.Data;
using Biblioteca.Web.Data.UnitOfWork;
using Biblioteca.Web.Services;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Biblioteca.Tests.Services;

public class LivroAppServiceTests
{
    private static BibliotecaDbContext CriarContexto()
    {
        var options = new DbContextOptionsBuilder<BibliotecaDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;

        return new BibliotecaDbContext(options);
    }

    private static Livro CriarLivro(string titulo = "Clean Code")
    {
        return new Livro(
            titulo,
            "Robert C. Martin",
            "Alta Books",
            "1ª edição",
            new DateTime(2008, 8, 1),
            425);
    }

    private static Usuario CriarUsuario()
    {
        return new Usuario("Marcos Felipe", "marcos@email.com");
    }

    [Fact]
    public void Criar_ComDadosValidos_DevePersistirLivroEInvalidarCache()
    {
        using var context = CriarContexto();
        var cacheVersionService = new CatalogoCacheVersionServiceFake();
        var service = new LivroAppService(new UnitOfWork(context), cacheVersionService);

        var livro = service.Criar(
            "Refactoring",
            "Martin Fowler",
            "Addison-Wesley",
            "2ª edição",
            new DateTime(2018, 11, 19),
            448);

        Assert.NotEqual(0, livro.Id);
        Assert.Single(context.Livros);
        Assert.Equal(1, cacheVersionService.InvalidateCount);
    }

    [Fact]
    public void Atualizar_ComLivroExistente_DevePersistirAlteracoesEInvalidarCache()
    {
        using var context = CriarContexto();
        var cacheVersionService = new CatalogoCacheVersionServiceFake();
        var service = new LivroAppService(new UnitOfWork(context), cacheVersionService);
        var livro = CriarLivro();

        context.Livros.Add(livro);
        context.SaveChanges();

        service.Atualizar(
            livro.Id,
            "Refactoring",
            "Martin Fowler",
            "Addison-Wesley",
            "2ª edição",
            new DateTime(2018, 11, 19),
            448);

        var atualizado = context.Livros.Single(l => l.Id == livro.Id);

        Assert.Equal("Refactoring", atualizado.Titulo);
        Assert.Equal(1, cacheVersionService.InvalidateCount);
    }

    [Fact]
    public void Atualizar_ComLivroInexistente_DeveLancarExcecao()
    {
        using var context = CriarContexto();
        var service = new LivroAppService(new UnitOfWork(context), new CatalogoCacheVersionServiceFake());

        var exception = Assert.Throws<InvalidOperationException>(() =>
            service.Atualizar(
                999,
                "Refactoring",
                "Martin Fowler",
                "Addison-Wesley",
                "2ª edição",
                new DateTime(2018, 11, 19),
                448));

        Assert.Equal(Messages.ErroLivroNaoEncontrado, exception.Message);
    }

    [Fact]
    public void Remover_ComLivroSemEmprestimos_DeveExcluirEInvalidarCache()
    {
        using var context = CriarContexto();
        var cacheVersionService = new CatalogoCacheVersionServiceFake();
        var service = new LivroAppService(new UnitOfWork(context), cacheVersionService);
        var livro = CriarLivro();

        context.Livros.Add(livro);
        context.SaveChanges();

        service.Remover(livro.Id);

        Assert.Empty(context.Livros);
        Assert.Equal(1, cacheVersionService.InvalidateCount);
    }

    [Fact]
    public void Remover_ComLivroComEmprestimos_DeveLancarExcecao()
    {
        using var context = CriarContexto();
        var service = new LivroAppService(new UnitOfWork(context), new CatalogoCacheVersionServiceFake());
        var livro = CriarLivro();
        var usuario = CriarUsuario();

        context.Livros.Add(livro);
        context.Usuarios.Add(usuario);
        context.SaveChanges();

        context.Emprestimos.Add(new Emprestimo(livro, usuario, DateTime.Today.AddDays(7)));
        context.SaveChanges();

        var exception = Assert.Throws<InvalidOperationException>(() => service.Remover(livro.Id));

        Assert.Equal(Messages.ErroLivroComEmprestimo, exception.Message);
    }

    private sealed class CatalogoCacheVersionServiceFake : ICatalogoCacheVersionService
    {
        public int InvalidateCount { get; private set; }

        public long GetCurrentVersion()
        {
            return 1;
        }

        public void Invalidate()
        {
            InvalidateCount++;
        }
    }
}
