using Biblioteca.Domain.Entities;
using Biblioteca.Web.Controllers;
using Biblioteca.Web.Data;
using Biblioteca.Web.Services;
using Biblioteca.Web.ViewModels;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace Biblioteca.Tests.Controllers;

public class CatalogoControllerTests
{
    [Fact]
    public void Index_CategoriaFiltraRelacaoRealEIsolaCacheDeOutrasCategorias()
    {
        using var context = CriarContexto();
        var romance = new Categoria("Romance");
        var fantasia = new Categoria("Fantasia");
        context.Categorias.AddRange(romance, fantasia);
        var livroRomance = CriarLivro("Romance de teste");
        var livroFantasia = CriarLivro("Fantasia de teste");
        context.Livros.AddRange(livroRomance, livroFantasia);
        context.SaveChanges();
        context.LivroCategorias.AddRange(new LivroCategoria(livroRomance.Id, romance.Id), new LivroCategoria(livroFantasia.Id, fantasia.Id));
        context.SaveChanges();
        var controller = CriarController(context);

        var primeiro = ObterIndexViewModel(controller.Index(categoriaId: romance.Id));
        var segundo = ObterIndexViewModel(controller.Index(categoriaId: fantasia.Id));
        var todos = ObterIndexViewModel(controller.Index());
        var inexistente = ObterIndexViewModel(controller.Index(categoriaId: int.MaxValue));

        Assert.Equal(livroRomance.Id, Assert.Single(primeiro.Livros).Id);
        Assert.Equal("Romance", primeiro.CategoriaNome);
        Assert.True(primeiro.HasFiltros);
        Assert.Equal(livroFantasia.Id, Assert.Single(segundo.Livros).Id);
        Assert.Equal(2, todos.TotalLivros);
        Assert.Empty(inexistente.Livros);
        Assert.True(inexistente.HasFiltros);
    }

    [Fact]
    public void Index_CategoriaMantemBuscaDisponibilidadeEPaginacao()
    {
        using var context = CriarContexto();
        var categoria = new Categoria("Romance");
        context.Categorias.Add(categoria);
        context.SaveChanges();
        for (var i = 0; i < 9; i++)
        {
            var livro = CriarLivro($"Leitura {i}", disponivel: i != 8);
            context.Livros.Add(livro);
            context.SaveChanges();
            context.LivroCategorias.Add(new LivroCategoria(livro.Id, categoria.Id));
        }
        context.SaveChanges();

        var model = ObterIndexViewModel(CriarController(context).Index(busca: "Leitura", disponibilidade: "disponiveis", page: 2, categoriaId: categoria.Id));
        Assert.Equal(8, model.TotalLivros);
        Assert.Equal(2, model.CurrentPage);
        Assert.Equal(2, model.TotalPages);
        Assert.Equal(2, model.Livros.Count);
        Assert.Equal(categoria.Id, model.CategoriaId);
    }

    private static BibliotecaDbContext CriarContexto()
    {
        var options = new DbContextOptionsBuilder<BibliotecaDbContext>()
            .UseInMemoryDatabase(databaseName: Guid.NewGuid().ToString())
            .Options;

        return new BibliotecaDbContext(options);
    }

    private static CatalogoController CriarController(BibliotecaDbContext context)
    {
        var cache = new MemoryCache(new MemoryCacheOptions());
        var cacheVersionService = new CatalogoCacheVersionService();

        return new CatalogoController(
            context,
            NullLogger<CatalogoController>.Instance,
            cache,
            cacheVersionService);
    }

    private static CatalogoController CriarController(
        BibliotecaDbContext context,
        MemoryCache cache,
        ICatalogoCacheVersionService cacheVersionService)
    {
        return new CatalogoController(
            context,
            NullLogger<CatalogoController>.Instance,
            cache,
            cacheVersionService);
    }

    private static Livro CriarLivro(
        string titulo,
        string autor = "Robert C. Martin",
        string editora = "Alta Books",
        bool disponivel = true)
    {
        var livro = new Livro(
            titulo,
            autor,
            editora,
            "1ª edição",
            new DateTime(2008, 8, 1),
            425);

        if (!disponivel)
        {
            livro.MarcarComoEmprestado();
        }

        return livro;
    }

    private static CatalogoIndexViewModel ObterIndexViewModel(IActionResult result)
    {
        var viewResult = Assert.IsType<ViewResult>(result);
        return Assert.IsType<CatalogoIndexViewModel>(viewResult.Model);
    }

    // =========================================================
    // Cenários base
    // =========================================================

    [Fact]
    public void Index_SemLivros_DeveRetornarViewModelVazioComUmaPagina()
    {
        using var context = CriarContexto();
        var controller = CriarController(context);

        var result = controller.Index();

        var model = ObterIndexViewModel(result);

        Assert.Empty(model.Livros);
        Assert.Equal(0, model.TotalLivros);
        Assert.Equal(0, model.TotalDisponiveis);
        Assert.Equal(0, model.TotalEmprestados);
        Assert.Equal(1, model.CurrentPage);
        Assert.Equal(1, model.TotalPages);
        Assert.False(model.HasPreviousPage);
        Assert.False(model.HasNextPage);
        Assert.Equal(string.Empty, model.Busca);
        Assert.Equal("todos", model.Disponibilidade);
        Assert.False(model.HasLivros);
        Assert.False(model.HasFiltros);
    }

    [Fact]
    public void Index_ComLivros_DeveRetornarOrdenadoPorTitulo()
    {
        using var context = CriarContexto();

        context.Livros.AddRange(
            CriarLivro("Refactoring"),
            CriarLivro("Clean Code"),
            CriarLivro("Domain-Driven Design"));

        context.SaveChanges();

        var controller = CriarController(context);

        var result = controller.Index();

        var model = ObterIndexViewModel(result);

        Assert.Equal(3, model.Livros.Count);
        Assert.Equal("Clean Code", model.Livros[0].Titulo);
        Assert.Equal("Domain-Driven Design", model.Livros[1].Titulo);
        Assert.Equal("Refactoring", model.Livros[2].Titulo);
        Assert.True(model.HasLivros);
    }

    [Fact]
    public void Index_ComMaisDeSeisLivros_DeveRetornarApenasPrimeiraPagina()
    {
        using var context = CriarContexto();

        for (var i = 1; i <= 8; i++)
        {
            context.Livros.Add(CriarLivro($"Livro {i:D2}"));
        }

        context.SaveChanges();

        var controller = CriarController(context);

        var result = controller.Index();

        var model = ObterIndexViewModel(result);

        Assert.Equal(6, model.Livros.Count);
        Assert.Equal(1, model.CurrentPage);
        Assert.Equal(2, model.TotalPages);
        Assert.False(model.HasPreviousPage);
        Assert.True(model.HasNextPage);
    }

    [Fact]
    public void Index_ComMaisDeSeisLivrosESegundaPagina_DeveRetornarItensRestantes()
    {
        using var context = CriarContexto();

        for (var i = 1; i <= 8; i++)
        {
            context.Livros.Add(CriarLivro($"Livro {i:D2}"));
        }

        context.SaveChanges();

        var controller = CriarController(context);

        var result = controller.Index(page: 2);

        var model = ObterIndexViewModel(result);

        Assert.Equal(2, model.Livros.Count);
        Assert.Equal("Livro 07", model.Livros[0].Titulo);
        Assert.Equal("Livro 08", model.Livros[1].Titulo);
        Assert.Equal(2, model.CurrentPage);
        Assert.Equal(2, model.TotalPages);
        Assert.True(model.HasPreviousPage);
        Assert.False(model.HasNextPage);
    }

    [Fact]
    public void Index_ComPaginaMenorQueUm_DeveAjustarParaPrimeiraPagina()
    {
        using var context = CriarContexto();

        context.Livros.AddRange(
            CriarLivro("Clean Code"),
            CriarLivro("Domain-Driven Design"));

        context.SaveChanges();

        var controller = CriarController(context);

        var result = controller.Index(page: 0);

        var model = ObterIndexViewModel(result);

        Assert.Equal(2, model.Livros.Count);
        Assert.Equal(1, model.CurrentPage);
        Assert.False(model.HasPreviousPage);
    }

    [Fact]
    public void Index_ComPaginaMaiorQueTotal_DeveAjustarParaUltimaPagina()
    {
        using var context = CriarContexto();

        for (var i = 1; i <= 13; i++)
        {
            context.Livros.Add(CriarLivro($"Livro {i:D2}"));
        }

        context.SaveChanges();

        var controller = CriarController(context);

        var result = controller.Index(page: 99);

        var model = ObterIndexViewModel(result);

        Assert.Single(model.Livros);
        Assert.Equal("Livro 13", model.Livros[0].Titulo);
        Assert.Equal(3, model.CurrentPage);
        Assert.Equal(3, model.TotalPages);
        Assert.True(model.HasPreviousPage);
        Assert.False(model.HasNextPage);
    }

    // =========================================================
    // Busca
    // =========================================================

    [Fact]
    public void Index_ComBuscaPorTitulo_DeveRetornarLivrosCorrespondentes()
    {
        using var context = CriarContexto();

        context.Livros.AddRange(
            CriarLivro("Clean Code"),
            CriarLivro("Domain-Driven Design"),
            CriarLivro("Refactoring"));

        context.SaveChanges();

        var controller = CriarController(context);

        var result = controller.Index(busca: "Clean");

        var model = ObterIndexViewModel(result);

        Assert.Single(model.Livros);
        Assert.Equal("Clean Code", model.Livros[0].Titulo);
        Assert.Equal("Clean", model.Busca);
        Assert.Equal(1, model.TotalLivros);
        Assert.True(model.HasFiltros);
    }

    [Fact]
    public void Index_ComBuscaPorAutor_DeveRetornarLivrosCorrespondentes()
    {
        using var context = CriarContexto();

        context.Livros.AddRange(
            CriarLivro("Clean Code", autor: "Robert C. Martin"),
            CriarLivro("Domain-Driven Design", autor: "Eric Evans"),
            CriarLivro("Refactoring", autor: "Martin Fowler"));

        context.SaveChanges();

        var controller = CriarController(context);

        var result = controller.Index(busca: "Eric");

        var model = ObterIndexViewModel(result);

        Assert.Single(model.Livros);
        Assert.Equal("Domain-Driven Design", model.Livros[0].Titulo);
        Assert.Equal("Eric", model.Busca);
        Assert.True(model.HasFiltros);
    }

    [Fact]
    public void Index_ComBuscaPorEditora_DeveRetornarLivrosCorrespondentes()
    {
        using var context = CriarContexto();

        context.Livros.AddRange(
            CriarLivro("Clean Code", editora: "Alta Books"),
            CriarLivro("C# Essencial", editora: "Casa do Código"),
            CriarLivro("Refactoring", editora: "Addison-Wesley"));

        context.SaveChanges();

        var controller = CriarController(context);

        var result = controller.Index(busca: "Casa");

        var model = ObterIndexViewModel(result);

        Assert.Single(model.Livros);
        Assert.Equal("C# Essencial", model.Livros[0].Titulo);
        Assert.Equal("Casa", model.Busca);
    }

    [Fact]
    public void Index_ComBuscaComEspacos_DeveNormalizarBusca()
    {
        using var context = CriarContexto();

        context.Livros.AddRange(
            CriarLivro("Clean Code"),
            CriarLivro("Domain-Driven Design"));

        context.SaveChanges();

        var controller = CriarController(context);

        var result = controller.Index(busca: "  Clean  ");

        var model = ObterIndexViewModel(result);

        Assert.Single(model.Livros);
        Assert.Equal("Clean", model.Busca);
    }

    [Fact]
    public void Index_ComBuscaSemResultado_DeveRetornarViewModelVazio()
    {
        using var context = CriarContexto();

        context.Livros.AddRange(
            CriarLivro("Clean Code"),
            CriarLivro("Domain-Driven Design"));

        context.SaveChanges();

        var controller = CriarController(context);

        var result = controller.Index(busca: "Livro Inexistente");

        var model = ObterIndexViewModel(result);

        Assert.Empty(model.Livros);
        Assert.Equal(0, model.TotalLivros);
        Assert.Equal(1, model.TotalPages);
        Assert.Equal(1, model.CurrentPage);
        Assert.Equal("Livro Inexistente", model.Busca);
        Assert.False(model.HasLivros);
        Assert.True(model.HasFiltros);
    }

    [Fact]
    public void Index_ComBuscaVazia_DeveRetornarTodosOsLivros()
    {
        using var context = CriarContexto();

        context.Livros.AddRange(
            CriarLivro("Clean Code"),
            CriarLivro("Domain-Driven Design"));

        context.SaveChanges();

        var controller = CriarController(context);

        var result = controller.Index(busca: "   ");

        var model = ObterIndexViewModel(result);

        Assert.Equal(2, model.Livros.Count);
        Assert.Equal(string.Empty, model.Busca);
        Assert.False(model.HasFiltros);
    }

    // =========================================================
    // Filtros
    // =========================================================

    [Fact]
    public void Index_ComFiltroDisponiveis_DeveRetornarSomenteLivrosDisponiveis()
    {
        using var context = CriarContexto();

        context.Livros.AddRange(
            CriarLivro("Livro Disponível 1"),
            CriarLivro("Livro Disponível 2"),
            CriarLivro("Livro Emprestado", disponivel: false));

        context.SaveChanges();

        var controller = CriarController(context);

        var result = controller.Index(disponibilidade: "disponiveis");

        var model = ObterIndexViewModel(result);

        Assert.Equal(2, model.Livros.Count);
        Assert.All(model.Livros, livro => Assert.True(livro.Disponivel));
        Assert.Equal("disponiveis", model.Disponibilidade);
        Assert.Equal(2, model.TotalLivros);
        Assert.Equal(2, model.TotalDisponiveis);
        Assert.Equal(0, model.TotalEmprestados);
        Assert.True(model.HasFiltros);
    }

    [Fact]
    public void Index_ComFiltroEmprestados_DeveRetornarSomenteLivrosEmprestados()
    {
        using var context = CriarContexto();

        context.Livros.AddRange(
            CriarLivro("Livro Disponível"),
            CriarLivro("Livro Emprestado 1", disponivel: false),
            CriarLivro("Livro Emprestado 2", disponivel: false));

        context.SaveChanges();

        var controller = CriarController(context);

        var result = controller.Index(disponibilidade: "emprestados");

        var model = ObterIndexViewModel(result);

        Assert.Equal(2, model.Livros.Count);
        Assert.All(model.Livros, livro => Assert.False(livro.Disponivel));
        Assert.Equal("emprestados", model.Disponibilidade);
        Assert.Equal(2, model.TotalLivros);
        Assert.Equal(0, model.TotalDisponiveis);
        Assert.Equal(2, model.TotalEmprestados);
        Assert.True(model.HasFiltros);
    }

    [Fact]
    public void Index_ComDisponibilidadeVazia_DeveUsarFiltroTodos()
    {
        using var context = CriarContexto();

        context.Livros.AddRange(
            CriarLivro("Livro Disponível"),
            CriarLivro("Livro Emprestado", disponivel: false));

        context.SaveChanges();

        var controller = CriarController(context);

        var result = controller.Index(disponibilidade: "   ");

        var model = ObterIndexViewModel(result);

        Assert.Equal(2, model.Livros.Count);
        Assert.Equal("todos", model.Disponibilidade);
        Assert.False(model.HasFiltros);
    }

    [Fact]
    public void Index_ComDisponibilidadeMaiusculaEComEspacos_DeveNormalizarDisponibilidade()
    {
        using var context = CriarContexto();

        context.Livros.AddRange(
            CriarLivro("Livro Disponível"),
            CriarLivro("Livro Emprestado", disponivel: false));

        context.SaveChanges();

        var controller = CriarController(context);

        var result = controller.Index(disponibilidade: "  DISPONIVEIS  ");

        var model = ObterIndexViewModel(result);

        Assert.Single(model.Livros);
        Assert.True(model.Livros[0].Disponivel);
        Assert.Equal("disponiveis", model.Disponibilidade);
    }

    [Fact]
    public void Index_ComDisponibilidadeInvalida_DeveRetornarTodos()
    {
        using var context = CriarContexto();

        context.Livros.AddRange(
            CriarLivro("Livro Disponível"),
            CriarLivro("Livro Emprestado", disponivel: false));

        context.SaveChanges();

        var controller = CriarController(context);

        var result = controller.Index(disponibilidade: "qualquer-coisa");

        var model = ObterIndexViewModel(result);

        Assert.Equal(2, model.Livros.Count);
        Assert.Equal("qualquer-coisa", model.Disponibilidade);
    }

    // =========================================================
    // Busca + filtro combinados
    // =========================================================

    [Fact]
    public void Index_ComBuscaEFiltroDisponiveis_DeveAplicarAmbosOsFiltros()
    {
        using var context = CriarContexto();

        context.Livros.AddRange(
            CriarLivro("Clean Code", disponivel: true),
            CriarLivro("Clean Architecture", disponivel: false),
            CriarLivro("Refactoring", disponivel: true));

        context.SaveChanges();

        var controller = CriarController(context);

        var result = controller.Index(busca: "Clean", disponibilidade: "disponiveis");

        var model = ObterIndexViewModel(result);

        Assert.Single(model.Livros);
        Assert.Equal("Clean Code", model.Livros[0].Titulo);
        Assert.True(model.Livros[0].Disponivel);
        Assert.Equal("Clean", model.Busca);
        Assert.Equal("disponiveis", model.Disponibilidade);
        Assert.Equal(1, model.TotalLivros);
        Assert.True(model.HasFiltros);
    }

    [Fact]
    public void Index_ComBuscaEFiltroEmprestados_DeveAplicarAmbosOsFiltros()
    {
        using var context = CriarContexto();

        context.Livros.AddRange(
            CriarLivro("Clean Code", disponivel: true),
            CriarLivro("Clean Architecture", disponivel: false),
            CriarLivro("Refactoring", disponivel: false));

        context.SaveChanges();

        var controller = CriarController(context);

        var result = controller.Index(busca: "Clean", disponibilidade: "emprestados");

        var model = ObterIndexViewModel(result);

        Assert.Single(model.Livros);
        Assert.Equal("Clean Architecture", model.Livros[0].Titulo);
        Assert.False(model.Livros[0].Disponivel);
        Assert.Equal("Clean", model.Busca);
        Assert.Equal("emprestados", model.Disponibilidade);
        Assert.Equal(1, model.TotalLivros);
        Assert.True(model.HasFiltros);
    }

    [Fact]
    public void Index_ComBuscaEFiltroSemResultado_DeveRetornarViewModelVazio()
    {
        using var context = CriarContexto();

        context.Livros.AddRange(
            CriarLivro("Clean Code", disponivel: true),
            CriarLivro("Clean Architecture", disponivel: true),
            CriarLivro("Refactoring", disponivel: false));

        context.SaveChanges();

        var controller = CriarController(context);

        var result = controller.Index(busca: "Clean", disponibilidade: "emprestados");

        var model = ObterIndexViewModel(result);

        Assert.Empty(model.Livros);
        Assert.Equal(0, model.TotalLivros);
        Assert.Equal(0, model.TotalDisponiveis);
        Assert.Equal(0, model.TotalEmprestados);
        Assert.Equal(1, model.TotalPages);
        Assert.Equal(1, model.CurrentPage);
        Assert.False(model.HasLivros);
        Assert.True(model.HasFiltros);
    }

    [Fact]
    public void Index_AposInvalidacaoDoCache_DeveRetornarDadosAtualizados()
    {
        using var context = CriarContexto();
        var cache = new MemoryCache(new MemoryCacheOptions());
        var cacheVersionService = new CatalogoCacheVersionService();
        var controller = CriarController(context, cache, cacheVersionService);

        context.Livros.Add(CriarLivro("Clean Code"));
        context.SaveChanges();

        var primeiroResultado = controller.Index();
        var primeiroModel = ObterIndexViewModel(primeiroResultado);

        Assert.Single(primeiroModel.Livros);

        context.Livros.Add(CriarLivro("Refactoring"));
        context.SaveChanges();
        cacheVersionService.Invalidate();

        var segundoResultado = controller.Index();
        var segundoModel = ObterIndexViewModel(segundoResultado);

        Assert.Equal(2, segundoModel.TotalLivros);
    }
    [Fact]
    public void Index_SearchMatchingOldEmptyMarker_MustNotReuseTheUnfilteredCatalog()
    {
        using var context = CriarContexto();
        context.Livros.Add(CriarLivro("Clean Code"));
        context.SaveChanges();
        var controller = CriarController(context);
        Assert.Single(ObterIndexViewModel(controller.Index()).Livros);
        Assert.Empty(ObterIndexViewModel(controller.Index(busca: "sem-busca")).Livros);
    }

    [Fact]
    public void Index_DifferentCaseSensitiveSearches_MustKeepTheirOwnResults()
    {
        using var context = CriarContexto();
        context.Livros.Add(CriarLivro("Clean Code"));
        context.SaveChanges();
        var controller = CriarController(context);
        Assert.Empty(ObterIndexViewModel(controller.Index(busca: "clean")).Livros);
        Assert.Single(ObterIndexViewModel(controller.Index(busca: "Clean")).Livros);
    }


    [Fact]
    public void Index_LogValuesCannotForgeLinesAndDoNotChangeSearchOrCacheSemantics()
    {
        using var context = CriarContexto();
        using var cache = new MemoryCache(new MemoryCacheOptions());
        var logger = new SearchLogRecorder();
        var controller = new CatalogoController(context, logger, cache, new CatalogoCacheVersionService());
        const string search = "Clean\r\nFORGED_EVENT_MARKER";

        var cold = ObterIndexViewModel(controller.Index(busca: search));
        var warm = ObterIndexViewModel(controller.Index(busca: search));

        Assert.Equal(search, cold.Busca);
        Assert.Equal(search, warm.Busca);
        Assert.Equal(new[] { "Clean\\r\\nFORGED_EVENT_MARKER", "Clean\\r\\nFORGED_EVENT_MARKER" }, logger.SearchValues);
    }

    private sealed class SearchLogRecorder : ILogger<CatalogoController>
    {
        public List<string> SearchValues { get; } = [];
        public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;
        public bool IsEnabled(LogLevel level) => true;
        public void Log<TState>(LogLevel level, EventId eventId, TState state, Exception? exception, Func<TState, Exception?, string> formatter)
        {
            if (state is IEnumerable<KeyValuePair<string, object?>> properties)
                SearchValues.AddRange(properties.Where(p => p.Key == "Busca").Select(p => p.Value?.ToString() ?? ""));
        }
    }
}
