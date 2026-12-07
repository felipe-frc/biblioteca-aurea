using Biblioteca.Web.Services;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;
using Xunit;

namespace Biblioteca.Tests.Services;

public class DatabaseConnectionResolverTests
{
    [Fact]
    public void Resolve_ComPlaceholderEmDevelopment_DeveUsarSqliteLocal()
    {
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["ConnectionStrings:DefaultConnection"] = "CONFIGURE_A_CONNECTION_STRING_IN_USER_SECRETS_OR_AZURE"
            })
            .Build();

        var environment = new HostEnvironmentFake(Environments.Development);

        var result = DatabaseConnectionResolver.Resolve(configuration, environment);

        Assert.True(result.UseSqlite);
        Assert.Contains("biblioteca-dev.db", result.ConnectionString);
    }

    [Fact]
    public void Resolve_ComPlaceholderForaDeDevelopment_DeveFalhar()
    {
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["ConnectionStrings:DefaultConnection"] = "CONFIGURE_A_CONNECTION_STRING_IN_USER_SECRETS_OR_AZURE"
            })
            .Build();

        var environment = new HostEnvironmentFake("Production");

        var exception = Assert.Throws<InvalidOperationException>(
            () => DatabaseConnectionResolver.Resolve(configuration, environment));

        Assert.Contains("DefaultConnection", exception.Message);
    }

    [Fact]
    public void Resolve_ComConnectionStringSqlServer_DevePreservarConfiguracao()
    {
        const string connectionString = "Server=(localdb)\\MSSQLLocalDB;Database=BibliotecaAurea;Trusted_Connection=True;TrustServerCertificate=True;";
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["ConnectionStrings:DefaultConnection"] = connectionString
            })
            .Build();

        var environment = new HostEnvironmentFake(Environments.Development);

        var result = DatabaseConnectionResolver.Resolve(configuration, environment);

        Assert.False(result.UseSqlite);
        Assert.Equal(connectionString, result.ConnectionString);
    }

    [Fact]
    public void Resolve_ComValorExemploNosSecretsEmDevelopment_DeveUsarSqliteLocal()
    {
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["ConnectionStrings:DefaultConnection"] = "SUA_CONNECTION_STRING"
            })
            .Build();

        var environment = new HostEnvironmentFake(Environments.Development);

        var result = DatabaseConnectionResolver.Resolve(configuration, environment);

        Assert.True(result.UseSqlite);
        Assert.Contains("biblioteca-dev.db", result.ConnectionString);
    }

    [Fact]
    public void Resolve_ComConnectionStringInvalidaEmDevelopment_DeveUsarSqliteLocal()
    {
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["ConnectionStrings:DefaultConnection"] = "Server"
            })
            .Build();

        var environment = new HostEnvironmentFake(Environments.Development);

        var result = DatabaseConnectionResolver.Resolve(configuration, environment);

        Assert.True(result.UseSqlite);
        Assert.Contains("biblioteca-dev.db", result.ConnectionString);
    }

    [Fact]
    public void Resolve_ComConnectionStringSqlServerUsandoDataSource_DeveIdentificarComoSqlServer()
    {
        const string connectionString = "Data Source=tcp:servidor.database.windows.net,1433;Initial Catalog=BibliotecaAurea;User Id=app_user;Password=PLACEHOLDER_ONLY;Encrypt=True;";
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["ConnectionStrings:DefaultConnection"] = connectionString
            })
            .Build();

        var environment = new HostEnvironmentFake("Production");

        var result = DatabaseConnectionResolver.Resolve(configuration, environment);

        Assert.False(result.UseSqlite);
        Assert.Equal(connectionString, result.ConnectionString);
    }

    [Fact]
    public void Resolve_ComConnectionStringSqliteEmMemoria_DeveIdentificarComoSqlite()
    {
        const string connectionString = "Data Source=:memory:";
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["ConnectionStrings:DefaultConnection"] = connectionString
            })
            .Build();

        var environment = new HostEnvironmentFake(Environments.Development);

        var result = DatabaseConnectionResolver.Resolve(configuration, environment);

        Assert.True(result.UseSqlite);
        Assert.Equal(connectionString, result.ConnectionString);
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
