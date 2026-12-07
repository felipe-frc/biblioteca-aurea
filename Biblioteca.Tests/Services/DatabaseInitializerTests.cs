using Biblioteca.Web.Data;
using Biblioteca.Web.Services;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace Biblioteca.Tests.Services;

public class DatabaseInitializerTests
{
    [Fact]
    public void ShouldApplyMigrationsOnStartup_EmDevelopmentSemConfiguracao_DeveRetornarTrue()
    {
        var config = new ConfigurationBuilder().Build();
        var env = new HostEnvironmentFake(Environments.Development);

        Assert.True(DatabaseInitializer.ShouldApplyMigrationsOnStartup(config, env));
    }

    [Fact]
    public void ShouldApplyMigrationsOnStartup_EmProductionSemConfiguracao_DeveRetornarFalse()
    {
        var config = new ConfigurationBuilder().Build();
        var env = new HostEnvironmentFake(Environments.Production);

        Assert.False(DatabaseInitializer.ShouldApplyMigrationsOnStartup(config, env));
    }

    [Fact]
    public void ShouldApplyMigrationsOnStartup_ComConfiguracaoExplicitaEmProduction_DeveRespeitarValor()
    {
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Database:ApplyMigrationsOnStartup"] = "true"
            })
            .Build();
        var env = new HostEnvironmentFake(Environments.Production);

        Assert.True(DatabaseInitializer.ShouldApplyMigrationsOnStartup(config, env));
    }

    [Fact]
    public void ShouldApplyMigrationsOnStartup_ComConfiguracaoFalseEmDevelopment_DeveRetornarFalse()
    {
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Database:ApplyMigrationsOnStartup"] = "false"
            })
            .Build();
        var env = new HostEnvironmentFake(Environments.Development);

        Assert.False(DatabaseInitializer.ShouldApplyMigrationsOnStartup(config, env));
    }

    [Fact]
    public void Initialize_ComSqlite_DeveCriarEsquemaComSucesso()
    {
        using var connection = new SqliteConnection("Data Source=:memory:");
        connection.Open();

        var options = new DbContextOptionsBuilder<BibliotecaDbContext>()
            .UseSqlite(connection)
            .Options;

        using var context = new BibliotecaDbContext(options);

        DatabaseInitializer.Initialize(
            context,
            useSqlite: true,
            applyMigrationsOnStartup: false,
            NullLogger.Instance);

        Assert.True(context.Database.CanConnect());
        Assert.Equal(0, context.Livros.Count());
    }

    private sealed class HostEnvironmentFake : IHostEnvironment
    {
        public HostEnvironmentFake(string environmentName)
        {
            EnvironmentName = environmentName;
            ApplicationName = "Biblioteca.Web";
            ContentRootPath = AppContext.BaseDirectory;
            ContentRootFileProvider = new NullFileProvider();
        }

        public string EnvironmentName { get; set; }
        public string ApplicationName { get; set; }
        public string ContentRootPath { get; set; }
        public IFileProvider ContentRootFileProvider { get; set; }
    }
}
