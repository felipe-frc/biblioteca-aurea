using System.Collections.Concurrent;
using Biblioteca.Domain.Entities;
using Biblioteca.Web.Constants;
using Biblioteca.Web.Data;
using Biblioteca.Web.Data.UnitOfWork;
using Biblioteca.Web.Services;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Biblioteca.Tests.Integration;

public class EmprestimoConcurrencyIntegrationTests
{
    [Fact]
    public async Task Realizar_RequisicoesConcorrentesParaMesmoLivroEmBancoRelacional_DevePermitirApenasUmEmprestimo()
    {
        var dbPath = Path.Combine(Path.GetTempPath(), $"biblioteca-concurrency-{Guid.NewGuid():N}.db");
        var connectionString = $"Data Source={dbPath};Cache=Shared";

        try
        {
            int livroId;
            var usuarioIds = new List<int>();

            using (var setupContext = CriarContextoSqlite(connectionString))
            {
                setupContext.Database.EnsureCreated();

                var livro = new Livro(
                    "Clean Architecture",
                    "Robert C. Martin",
                    "Alta Books",
                    "1ª edição",
                    new DateTime(2017, 9, 10),
                    432);

                setupContext.Livros.Add(livro);

                for (var i = 1; i <= 5; i++)
                {
                    setupContext.Usuarios.Add(new Usuario($"Leitor {i}", $"leitor{i}@biblioteca.test"));
                }

                setupContext.SaveChanges();
                livroId = livro.Id;
                usuarioIds = setupContext.Usuarios.Select(u => u.Id).ToList();
            }

            var startGate = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
            var sucessos = new ConcurrentBag<int>();
            var falhasDeDisponibilidade = new ConcurrentBag<string>();
            var outrosErros = new ConcurrentBag<Exception>();

            var tasks = usuarioIds.Select(usuarioId => Task.Run(async () =>
            {
                await startGate.Task;

                using var context = CriarContextoSqlite(connectionString);
                using var uow = new UnitOfWork(context);
                var service = new EmprestimoAppService(uow);

                try
                {
                    var emprestimo = service.Realizar(livroId, usuarioId, DateTime.Today.AddDays(7));
                    sucessos.Add(emprestimo.Id);
                }
                catch (InvalidOperationException ex) when (ex.Message == Messages.ErroLivroNaoDisponivel)
                {
                    falhasDeDisponibilidade.Add(ex.Message);
                }
                catch (Exception ex)
                {
                    outrosErros.Add(ex);
                }
            })).ToArray();

            startGate.SetResult();
            await Task.WhenAll(tasks);

            Assert.Empty(outrosErros);
            Assert.Single(sucessos);
            Assert.Equal(usuarioIds.Count - 1, falhasDeDisponibilidade.Count);

            using var verifyContext = CriarContextoSqlite(connectionString);
            var emprestimosAtivos = verifyContext.Emprestimos
                .Count(e => e.LivroId == livroId && e.DataDevolucao == null);
            var livroFinal = verifyContext.Livros.Single(l => l.Id == livroId);

            Assert.Equal(1, emprestimosAtivos);
            Assert.False(livroFinal.Disponivel);
        }
        finally
        {
            Microsoft.Data.Sqlite.SqliteConnection.ClearAllPools();
            if (File.Exists(dbPath))
                File.Delete(dbPath);
        }
    }

    [Fact]
    public void IndiceUnicoFiltrado_DevePermitirNovoEmprestimoAposDevolucaoEmBancoRelacional()
    {
        var dbPath = Path.Combine(Path.GetTempPath(), $"biblioteca-unique-idx-{Guid.NewGuid():N}.db");
        var connectionString = $"Data Source={dbPath}";

        try
        {
            using var context = CriarContextoSqlite(connectionString);
            context.Database.EnsureCreated();

            var livro = new Livro(
                "Domain-Driven Design",
                "Eric Evans",
                "Alta Books",
                "1ª edição",
                new DateTime(2003, 8, 30),
                560);
            var usuario1 = new Usuario("Alice", "alice@biblioteca.test");
            var usuario2 = new Usuario("Bruno", "bruno@biblioteca.test");

            context.Livros.Add(livro);
            context.Usuarios.AddRange(usuario1, usuario2);
            context.SaveChanges();

            using var uow = new UnitOfWork(context);
            var service = new EmprestimoAppService(uow);

            var emp1 = service.Realizar(livro.Id, usuario1.Id, DateTime.Today.AddDays(7));
            service.Devolver(emp1.Id);

            var emp2 = service.Realizar(livro.Id, usuario2.Id, DateTime.Today.AddDays(7));

            Assert.NotEqual(emp1.Id, emp2.Id);
            Assert.Equal(2, context.Emprestimos.Count(e => e.LivroId == livro.Id));
            Assert.Equal(1, context.Emprestimos.Count(e => e.LivroId == livro.Id && e.DataDevolucao == null));
        }
        finally
        {
            Microsoft.Data.Sqlite.SqliteConnection.ClearAllPools();
            if (File.Exists(dbPath))
                File.Delete(dbPath);
        }
    }

    [Fact]
    public void ConcorrenciaOtimista_QuandoLivroDisponivelAlteradoExternamente_DeveLancarErroLivroNaoDisponivel()
    {
        var dbPath = Path.Combine(Path.GetTempPath(), $"biblioteca-optlock-{Guid.NewGuid():N}.db");
        var connectionString = $"Data Source={dbPath}";

        try
        {
            int livroId;
            int usuario1Id;
            int usuario2Id;

            using (var setup = CriarContextoSqlite(connectionString))
            {
                setup.Database.EnsureCreated();
                var livro = new Livro("Refactoring", "Martin Fowler", "Novatec", "2ª edição", new DateTime(2019, 1, 1), 448);
                var u1 = new Usuario("Carlos", "carlos@biblioteca.test");
                var u2 = new Usuario("Diana", "diana@biblioteca.test");
                setup.Livros.Add(livro);
                setup.Usuarios.AddRange(u1, u2);
                setup.SaveChanges();
                livroId = livro.Id;
                usuario1Id = u1.Id;
                usuario2Id = u2.Id;
            }

            // Carrega o mesmo livro em dois contextos separados antes de qualquer empréstimo
            using var ctx1 = CriarContextoSqlite(connectionString);
            using var ctx2 = CriarContextoSqlite(connectionString);

            var livroCtx1 = ctx1.Livros.Single(l => l.Id == livroId);
            var livroCtx2 = ctx2.Livros.Single(l => l.Id == livroId);
            Assert.True(livroCtx1.Disponivel);
            Assert.True(livroCtx2.Disponivel);

            // Primeiro contexto conclui o empréstimo
            using var uow1 = new UnitOfWork(ctx1);
            var svc1 = new EmprestimoAppService(uow1);
            svc1.Realizar(livroId, usuario1Id, DateTime.Today.AddDays(7));

            // Segundo contexto ainda tem o livro em memória como Disponivel = true,
            // mas o token de concorrência + índice único devem bloquear
            using var uow2 = new UnitOfWork(ctx2);
            var svc2 = new EmprestimoAppService(uow2);

            var ex = Assert.Throws<InvalidOperationException>(() =>
                svc2.Realizar(livroId, usuario2Id, DateTime.Today.AddDays(7)));

            Assert.Equal(Messages.ErroLivroNaoDisponivel, ex.Message);
        }
        finally
        {
            Microsoft.Data.Sqlite.SqliteConnection.ClearAllPools();
            if (File.Exists(dbPath))
                File.Delete(dbPath);
        }
    }

    private static BibliotecaDbContext CriarContextoSqlite(string connectionString)
    {
        var options = new DbContextOptionsBuilder<BibliotecaDbContext>()
            .UseSqlite(connectionString)
            .Options;

        return new BibliotecaDbContext(options);
    }
}
