using System.Net;
using System.Text.Json;
using Biblioteca.Web.Data;
using Biblioteca.Web.Services;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace Biblioteca.Tests.Services;

public class HealthChecksTests
{
    [Fact]
    public async Task DatabaseHealthCheck_ComBancoAcessivel_DeveRetornarHealthy()
    {
        var options = new DbContextOptionsBuilder<BibliotecaDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;

        using var context = new BibliotecaDbContext(options);
        var check = new DatabaseHealthCheck(context, NullLogger<DatabaseHealthCheck>.Instance);

        var result = await check.CheckHealthAsync(new HealthCheckContext());

        Assert.Equal(HealthStatus.Healthy, result.Status);
        Assert.Null(result.Exception);
    }

    [Fact]
    public async Task DatabaseHealthCheck_ComContextoDescartado_DeveRetornarUnhealthySemExporDetalhes()
    {
        var options = new DbContextOptionsBuilder<BibliotecaDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;

        var context = new BibliotecaDbContext(options);
        context.Dispose();

        var check = new DatabaseHealthCheck(context, NullLogger<DatabaseHealthCheck>.Instance);

        var result = await check.CheckHealthAsync(new HealthCheckContext());

        Assert.Equal(HealthStatus.Unhealthy, result.Status);
        Assert.Null(result.Exception);
        Assert.Null(result.Description);
    }

    [Fact]
    public async Task HealthEndpoints_QuandoSaudavel_DevemRetornar200SemVazarDetalhes()
    {
        var dbPath = Path.Combine(Path.GetTempPath(), $"biblioteca-health-{Guid.NewGuid():N}.db");

        try
        {
            await using var factory = CriarFactory(dbPath);
            using var client = factory.CreateClient();

            var liveResponse = await client.GetAsync("/health/live");
            var readyResponse = await client.GetAsync("/health/ready");

            Assert.Equal(HttpStatusCode.OK, liveResponse.StatusCode);
            Assert.Equal(HttpStatusCode.OK, readyResponse.StatusCode);

            var liveBody = await liveResponse.Content.ReadAsStringAsync();
            var readyBody = await readyResponse.Content.ReadAsStringAsync();

            using var liveJson = JsonDocument.Parse(liveBody);
            using var readyJson = JsonDocument.Parse(readyBody);

            Assert.Equal("Healthy", liveJson.RootElement.GetProperty("status").GetString());
            Assert.Equal("Healthy", readyJson.RootElement.GetProperty("status").GetString());
            Assert.Equal("Healthy", readyJson.RootElement.GetProperty("checks").GetProperty("database").GetString());
            Assert.DoesNotContain(dbPath, readyBody, StringComparison.OrdinalIgnoreCase);
            Assert.DoesNotContain("Data Source", readyBody, StringComparison.OrdinalIgnoreCase);
        }
        finally
        {
            Microsoft.Data.Sqlite.SqliteConnection.ClearAllPools();
            if (File.Exists(dbPath))
                File.Delete(dbPath);
        }
    }

    [Fact]
    public async Task HealthReady_QuandoDependenciaIndisponivel_DeveRetornar503SemDetalhesInternos()
    {
        var dbPath = Path.Combine(Path.GetTempPath(), $"biblioteca-health-unhealthy-{Guid.NewGuid():N}.db");

        try
        {
            await using var factory = CriarFactory(dbPath).WithWebHostBuilder(builder =>
            {
                builder.ConfigureServices(services =>
                {
                    services.Configure<HealthCheckServiceOptions>(options =>
                    {
                        var existing = options.Registrations.FirstOrDefault(r => r.Name == "database");
                        if (existing is not null)
                            options.Registrations.Remove(existing);

                        options.Registrations.Add(new HealthCheckRegistration(
                            "database",
                            _ => new UnhealthyCheckStub(),
                            failureStatus: HealthStatus.Unhealthy,
                            tags: new[] { "ready" }));
                    });
                });
            });

            using var client = factory.CreateClient();

            var liveResponse = await client.GetAsync("/health/live");
            var readyResponse = await client.GetAsync("/health/ready");

            Assert.Equal(HttpStatusCode.OK, liveResponse.StatusCode);
            Assert.Equal(HttpStatusCode.ServiceUnavailable, readyResponse.StatusCode);

            var readyBody = await readyResponse.Content.ReadAsStringAsync();
            using var readyJson = JsonDocument.Parse(readyBody);

            Assert.Equal("Unhealthy", readyJson.RootElement.GetProperty("status").GetString());
            Assert.Equal("Unhealthy", readyJson.RootElement.GetProperty("checks").GetProperty("database").GetString());
            Assert.DoesNotContain("ConnectionString", readyBody, StringComparison.OrdinalIgnoreCase);
            Assert.DoesNotContain("Exception", readyBody, StringComparison.OrdinalIgnoreCase);
        }
        finally
        {
            Microsoft.Data.Sqlite.SqliteConnection.ClearAllPools();
            if (File.Exists(dbPath))
                File.Delete(dbPath);
        }
    }

    private static WebApplicationFactory<Program> CriarFactory(string dbPath)
    {
        return new WebApplicationFactory<Program>()
            .WithWebHostBuilder(builder =>
            {
                builder.UseEnvironment("Development");
                builder.ConfigureAppConfiguration((_, config) =>
                {
                    config.AddInMemoryCollection(new Dictionary<string, string?>
                    {
                        ["ConnectionStrings:DefaultConnection"] = $"Data Source={dbPath}"
                    });
                });
            });
    }

    private sealed class UnhealthyCheckStub : IHealthCheck
    {
        public Task<HealthCheckResult> CheckHealthAsync(
            HealthCheckContext context,
            CancellationToken cancellationToken = default)
            => Task.FromResult(HealthCheckResult.Unhealthy());
    }
}
