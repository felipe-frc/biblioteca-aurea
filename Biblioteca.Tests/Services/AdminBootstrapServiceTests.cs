using Biblioteca.Domain.Entities;
using Biblioteca.Web.Data;
using Biblioteca.Web.Data.UnitOfWork;
using Biblioteca.Web.Services;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace Biblioteca.Tests.Services;

public class AdminBootstrapServiceTests
{
    private static BibliotecaDbContext CriarContexto()
    {
        var options = new DbContextOptionsBuilder<BibliotecaDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;

        return new BibliotecaDbContext(options);
    }

    [Fact]
    public void EnsureSeeded_ComBootstrapConfigurado_DeveCriarPrimeiroAdminComHash()
    {
        using var context = CriarContexto();
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["BootstrapAdmin:Username"] = "admin",
                ["BootstrapAdmin:Password"] = "Admin@123456"
            })
            .Build();

        var service = new AdminBootstrapService(
            configuration,
            new UnitOfWork(context),
            new PasswordHasher<AdminAccount>(),
            NullLogger<AdminBootstrapService>.Instance);

        service.EnsureSeeded();

        var admin = Assert.Single(context.AdminAccounts);
        Assert.Equal("admin", admin.Username);
        Assert.NotEqual("Admin@123456", admin.PasswordHash);
        Assert.True(admin.IsActive);
    }

    [Fact]
    public void EnsureSeeded_ComAdminExistente_NaoDeveDuplicarCadastro()
    {
        using var context = CriarContexto();
        var hasher = new PasswordHasher<AdminAccount>();
        var admin = new AdminAccount("admin", "placeholder");
        admin.AtualizarSenhaHash(hasher.HashPassword(admin, "Admin@123456"));
        context.AdminAccounts.Add(admin);
        context.SaveChanges();

        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["BootstrapAdmin:Username"] = "outro-admin",
                ["BootstrapAdmin:Password"] = "Outra@123456"
            })
            .Build();

        var service = new AdminBootstrapService(
            configuration,
            new UnitOfWork(context),
            hasher,
            NullLogger<AdminBootstrapService>.Instance);

        service.EnsureSeeded();

        Assert.Single(context.AdminAccounts);
        Assert.Equal("admin", context.AdminAccounts.Single().Username);
    }

    [Fact]
    public void EnsureSeeded_SemBootstrapConfigurado_NaoDeveCriarAdmin()
    {
        using var context = CriarContexto();
        var configuration = new ConfigurationBuilder().Build();

        var service = new AdminBootstrapService(
            configuration,
            new UnitOfWork(context),
            new PasswordHasher<AdminAccount>(),
            NullLogger<AdminBootstrapService>.Instance);

        service.EnsureSeeded();

        Assert.Empty(context.AdminAccounts);
    }

    [Fact]
    public void EnsureSeeded_ComSenhaFraca_DeveFalhar()
    {
        using var context = CriarContexto();
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["BootstrapAdmin:Username"] = "admin",
                ["BootstrapAdmin:Password"] = "123456"
            })
            .Build();

        var service = new AdminBootstrapService(
            configuration,
            new UnitOfWork(context),
            new PasswordHasher<AdminAccount>(),
            NullLogger<AdminBootstrapService>.Instance);

        var exception = Assert.Throws<InvalidOperationException>(() => service.EnsureSeeded());

        Assert.Contains("BootstrapAdmin:Password", exception.Message);
        Assert.Empty(context.AdminAccounts);
    }

    [Fact]
    public void EnsureSeeded_ComResetExistingPassword_DeveAtualizarHashDoAdminExistente()
    {
        using var context = CriarContexto();
        var hasher = new PasswordHasher<AdminAccount>();
        var admin = new AdminAccount("admin", "placeholder");
        admin.AtualizarSenhaHash(hasher.HashPassword(admin, "Admin@123456"));
        var hashAntigo = admin.PasswordHash;

        context.AdminAccounts.Add(admin);
        context.SaveChanges();

        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["BootstrapAdmin:Username"] = "admin",
                ["BootstrapAdmin:Password"] = "Admin@20102021",
                ["BootstrapAdmin:ResetExistingPassword"] = "true"
            })
            .Build();

        var service = new AdminBootstrapService(
            configuration,
            new UnitOfWork(context),
            hasher,
            NullLogger<AdminBootstrapService>.Instance);

        service.EnsureSeeded();

        var adminAtualizado = Assert.Single(context.AdminAccounts);
        Assert.NotEqual(hashAntigo, adminAtualizado.PasswordHash);
        Assert.Equal(
            PasswordVerificationResult.Success,
            hasher.VerifyHashedPassword(adminAtualizado, adminAtualizado.PasswordHash, "Admin@20102021"));
    }
}
