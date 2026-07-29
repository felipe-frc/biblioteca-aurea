using Biblioteca.Domain.Entities;
using Biblioteca.Web.Constants;
using Biblioteca.Web.Data;
using Biblioteca.Web.Data.UnitOfWork;
using Biblioteca.Web.Services;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Biblioteca.Tests.Services;

public class AdminAuthServiceTests
{
    private static BibliotecaDbContext CriarContexto()
    {
        var options = new DbContextOptionsBuilder<BibliotecaDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;

        return new BibliotecaDbContext(options);
    }

    [Fact]
    public void Authenticate_SemAdminProvisionado_DeveRetornarNotProvisioned()
    {
        using var context = CriarContexto();
        var service = new AdminAuthService(new UnitOfWork(context), new PasswordHasher<AdminAccount>());

        var result = service.Authenticate("admin", "123456");

        Assert.Equal(AdminAuthenticationStatus.NotProvisioned, result.Status);
    }

    [Fact]
    public void Authenticate_ComCredenciaisValidas_DeveAutenticarEAtualizarUltimoLogin()
    {
        using var context = CriarContexto();
        var hasher = new PasswordHasher<AdminAccount>();
        var admin = new AdminAccount("admin", "placeholder");
        admin.AtualizarSenhaHash(hasher.HashPassword(admin, "123456"));

        context.AdminAccounts.Add(admin);
        context.SaveChanges();

        var service = new AdminAuthService(new UnitOfWork(context), hasher);

        var result = service.Authenticate("admin", "123456");

        Assert.True(result.Succeeded);
        Assert.NotNull(result.Account);
        Assert.Equal("admin", result.Account!.Username);
        Assert.NotNull(context.AdminAccounts.Single().LastLoginAtUtc);
    }

    [Fact]
    public void Authenticate_ComSenhaInvalida_DeveRetornarCredenciaisInvalidas()
    {
        using var context = CriarContexto();
        var hasher = new PasswordHasher<AdminAccount>();
        var admin = new AdminAccount("admin", "placeholder");
        admin.AtualizarSenhaHash(hasher.HashPassword(admin, "123456"));

        context.AdminAccounts.Add(admin);
        context.SaveChanges();

        var service = new AdminAuthService(new UnitOfWork(context), hasher);

        var result = service.Authenticate("admin", "senha-errada");

        Assert.Equal(AdminAuthenticationStatus.InvalidCredentials, result.Status);
    }

    [Fact]
    public void Authenticate_ComAdminInativo_DeveRetornarCredenciaisInvalidas()
    {
        using var context = CriarContexto();
        var hasher = new PasswordHasher<AdminAccount>();
        var admin = new AdminAccount("admin", "placeholder");
        admin.AtualizarSenhaHash(hasher.HashPassword(admin, "123456"));
        admin.Desativar();

        context.AdminAccounts.Add(admin);
        context.SaveChanges();

        var service = new AdminAuthService(new UnitOfWork(context), hasher);

        var result = service.Authenticate("admin", "123456");

        Assert.Equal(AdminAuthenticationStatus.InvalidCredentials, result.Status);
    }
}
