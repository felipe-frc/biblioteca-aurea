using Biblioteca.Domain.Entities;
using Biblioteca.Web.Controllers;
using Biblioteca.Web.Data;
using Biblioteca.Web.ViewModels;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Biblioteca.Tests.Controllers;

public class HomeControllerTests
{
    [Fact]
    public async Task Index_UsaIdsPersistidosSemCriarCategoriasEIncluiOutrasColecoes()
    {
        var options = new DbContextOptionsBuilder<BibliotecaDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        using var context = new BibliotecaDbContext(options);
        var romance = new Categoria("Romance");
        var outra = new Categoria("Poesia", "Outras vozes do acervo.");
        context.Categorias.AddRange(romance, outra);
        await context.SaveChangesAsync();

        var result = Assert.IsType<ViewResult>(await new HomeController(context).Index());
        var model = Assert.IsType<HomeIndexViewModel>(result.Model);

        Assert.Equal(romance.Id, model.Categorias.Single(c => c.Nome == "Romance").Id);
        Assert.Null(model.Categorias.Single(c => c.Nome == "Fantasia").Id);
        Assert.Equal(outra.Id, model.Categorias.Single(c => c.Nome == "Poesia").Id);
        Assert.Equal(9, model.Categorias.Count);
        Assert.Equal(2, await context.Categorias.CountAsync());
    }

    [Fact]
    public void Colecao_NormalizaAcentosECaixaSemInventarIds()
    {
        var model = HomeIndexViewModel.Criar([new Categoria("FICCAO CIENTIFICA")]);
        Assert.Equal(8, model.Categorias.Count);
        Assert.Single(model.Categorias, c => c.Id.HasValue);
        Assert.Equal("Ficção científica", model.Categorias.Single(c => c.Id.HasValue).Nome);
    }
}
