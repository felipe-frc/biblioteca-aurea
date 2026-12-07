using System.Collections.Concurrent;
using Biblioteca.Domain.Entities;
using Biblioteca.Web.Constants;
using Biblioteca.Web.Data;
using Biblioteca.Web.Data.UnitOfWork;
using Biblioteca.Web.Services;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Biblioteca.Tests.Integration;

public class SqlServerRelationalIntegrationTests
{
    public const string SqlServerConnectionEnvVar = "BIBLIOTECA_SQLSERVER_TEST_CONNECTION";

    [Fact]
    public async Task SqlServer_MigrationsIntegridadeEConcorrencia_QuandoConfigurado_DeveValidarFluxoCompleto()
    {
        var baseConnectionString = Environment.GetEnvironmentVariable(SqlServerConnectionEnvVar);
        if (string.IsNullOrWhiteSpace(baseConnectionString))
        {
            // Quando SQL Server isolado nao esta configurado no ambiente atual,
            // a validacao relacional equivalente permanece coberta pelos testes SQLite.
            return;
        }

        var isolatedDbName = $"BibliotecaAureaTest_{Guid.NewGuid():N}";
        var builder = new Microsoft.Data.SqlClient.SqlConnectionStringBuilder(baseConnectionString)
        {
            InitialCatalog = isolatedDbName
        };
        var isolatedConnectionString = builder.ConnectionString;

        var options = new DbContextOptionsBuilder<BibliotecaDbContext>()
            .UseSqlServer(isolatedConnectionString)
            .Options;

        try
        {
            // 1. Valida toda a cadeia de migrations em banco SQL Server isolado
            using (var migrateContext = new BibliotecaDbContext(options))
            {
                await migrateContext.Database.MigrateAsync();
                Assert.True(await migrateContext.Database.CanConnectAsync());

                var pending = await migrateContext.Database.GetPendingMigrationsAsync();
                Assert.Empty(pending);
            }

            // 2. Valida constraints relacionais e concorrência de empréstimos por exemplar
            int livroId;
            int exemplarId;
            List<int> usuarioIds;

            using (var setupContext = new BibliotecaDbContext(options))
            {
                var livro = new Livro(
                    "Designing Data-Intensive Applications",
                    "Martin Kleppmann",
                    "O'Reilly",
                    "1ª edição",
                    new DateTime(2017, 3, 16),
                    616);

                setupContext.Livros.Add(livro);
                for (var i = 1; i <= 6; i++)
                {
                    setupContext.Usuarios.Add(new Usuario($"Leitor SQL {i}", $"sql{i}@biblioteca.test"));
                }

                await setupContext.SaveChangesAsync();

                var exemplar = new Exemplar(livro, "EX-SQL-01");
                setupContext.Exemplares.Add(exemplar);
                await setupContext.SaveChangesAsync();

                livroId = livro.Id;
                exemplarId = exemplar.Id;
                usuarioIds = await setupContext.Usuarios.Select(u => u.Id).ToListAsync();
            }

            // 3. Empréstimos simultâneos concorrentes no SQL Server
            var gate = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
            var sucessos = new ConcurrentBag<int>();
            var bloqueios = new ConcurrentBag<string>();
            var errosInesperados = new ConcurrentBag<Exception>();

            var tasks = usuarioIds.Select(usuarioId => Task.Run(async () =>
            {
                await gate.Task;

                using var ctx = new BibliotecaDbContext(options);
                using var uow = new UnitOfWork(ctx);
                var service = new EmprestimoAppService(uow);

                try
                {
                    var emp = service.RealizarPorExemplar(exemplarId, usuarioId, DateTime.Today.AddDays(7));
                    sucessos.Add(emp.Id);
                }
                catch (InvalidOperationException ex) when (ex.Message == Messages.ErroLivroNaoDisponivel)
                {
                    bloqueios.Add(ex.Message);
                }
                catch (Exception ex)
                {
                    errosInesperados.Add(ex);
                }
            })).ToArray();

            gate.SetResult();
            await Task.WhenAll(tasks);

            Assert.Empty(errosInesperados);
            Assert.Single(sucessos);
            Assert.Equal(usuarioIds.Count - 1, bloqueios.Count);

            // 4. Devolução + novo empréstimo permitido pelo índice único filtrado
            var emprestimoId = sucessos.Single();
            using (var returnCtx = new BibliotecaDbContext(options))
            using (var uow = new UnitOfWork(returnCtx))
            {
                var service = new EmprestimoAppService(uow);
                service.Devolver(emprestimoId);
                var segundo = service.Realizar(livroId, usuarioIds[0], DateTime.Today.AddDays(10));
                Assert.NotEqual(emprestimoId, segundo.Id);
            }

            // 5. Restrição de e-mail único no SQL Server
            using (var dupCtx = new BibliotecaDbContext(options))
            {
                dupCtx.Usuarios.Add(new Usuario("Duplicado", "sql1@biblioteca.test"));
                await Assert.ThrowsAsync<DbUpdateException>(() => dupCtx.SaveChangesAsync());
            }
        }
        finally
        {
            using var cleanupContext = new BibliotecaDbContext(options);
            await cleanupContext.Database.EnsureDeletedAsync();
        }
    }
}
