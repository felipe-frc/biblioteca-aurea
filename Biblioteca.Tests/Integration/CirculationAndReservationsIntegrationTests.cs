using System.Collections.Concurrent;
using System.Reflection;
using Biblioteca.Domain.Entities;
using Biblioteca.Domain.Enums;
using Biblioteca.Web.Configuration;
using Biblioteca.Web.Constants;
using Biblioteca.Web.Data;
using Biblioteca.Web.Data.UnitOfWork;
using Biblioteca.Web.Services;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Xunit;

namespace Biblioteca.Tests.Integration;

public class CirculationAndReservationsIntegrationTests
{
    [Fact]
    public async Task MultiplosExemplares_EmprestimosSimultaneosDeExemplaresDiferentesEMesmoExemplar_DevemRespeitarConcorrencia()
    {
        var dbPath = Path.Combine(Path.GetTempPath(), $"biblioteca-v4-copies-{Guid.NewGuid():N}.db");
        var cs = $"Data Source={dbPath};Cache=Shared";

        try
        {
            int livroId, ex1Id, ex2Id, u1Id, u2Id, u3Id;

            using (var setup = CriarContextoSqlite(cs))
            {
                setup.Database.EnsureCreated();
                var livro = new Livro("Clean Code", "Robert C. Martin", "Alta Books", "1ª", new DateTime(2008, 8, 1), 425);
                var u1 = new Usuario("Leitor 1", "l1@v4.test");
                var u2 = new Usuario("Leitor 2", "l2@v4.test");
                var u3 = new Usuario("Leitor 3", "l3@v4.test");
                setup.Livros.Add(livro);
                setup.Usuarios.AddRange(u1, u2, u3);
                setup.SaveChanges();

                var ex1 = new Exemplar(livro, "EX-CC-01");
                var ex2 = new Exemplar(livro, "EX-CC-02");
                setup.Exemplares.AddRange(ex1, ex2);
                setup.SaveChanges();

                livroId = livro.Id;
                ex1Id = ex1.Id;
                ex2Id = ex2.Id;
                u1Id = u1.Id;
                u2Id = u2.Id;
                u3Id = u3.Id;
            }

            // 1. Dois usuários podem emprestar exemplares diferentes da mesma obra simultaneamente
            using (var ctx = CriarContextoSqlite(cs))
            using (var uow = new UnitOfWork(ctx))
            {
                var svc = new EmprestimoAppService(uow);
                var e1 = svc.RealizarPorExemplar(ex1Id, u1Id, DateTime.Today.AddDays(7));
                Assert.Equal(ex1Id, e1.ExemplarId);
                Assert.True(ctx.Livros.Single(l => l.Id == livroId).Disponivel);

                var e2 = svc.RealizarPorExemplar(ex2Id, u2Id, DateTime.Today.AddDays(7));
                Assert.Equal(ex2Id, e2.ExemplarId);
                Assert.False(ctx.Livros.Single(l => l.Id == livroId).Disponivel);

                // Devolve ex1 para testar corrida no mesmo exemplar
                svc.Devolver(e1.Id);
                Assert.True(ctx.Livros.Single(l => l.Id == livroId).Disponivel);
            }

            // 2. Corrida no mesmo exemplar ex1: somente 1 sucesso permitido
            var gate = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
            var sucessos = new ConcurrentBag<int>();
            var falhas = new ConcurrentBag<string>();

            var tasks = new[] { u1Id, u3Id }.Select(uid => Task.Run(async () =>
            {
                await gate.Task;
                using var c = CriarContextoSqlite(cs);
                using var u = new UnitOfWork(c);
                var s = new EmprestimoAppService(u);
                try
                {
                    var emp = s.RealizarPorExemplar(ex1Id, uid, DateTime.Today.AddDays(7));
                    sucessos.Add(emp.Id);
                }
                catch (InvalidOperationException ex) when (ex.Message == Messages.ErroLivroNaoDisponivel)
                {
                    falhas.Add(ex.Message);
                }
            })).ToArray();

            gate.SetResult();
            await Task.WhenAll(tasks);

            Assert.Single(sucessos);
            Assert.Single(falhas);
        }
        finally
        {
            SqliteConnection.ClearAllPools();
            if (File.Exists(dbPath))
                File.Delete(dbPath);
        }
    }

    [Fact]
    public void ReservasFilaFifo_DevolucaoCancelamentoAtendimentoEExpiracao_DevemSerDeterministicos()
    {
        var dbPath = Path.Combine(Path.GetTempPath(), $"biblioteca-v4-res-{Guid.NewGuid():N}.db");
        var cs = $"Data Source={dbPath}";

        try
        {
            using var ctx = CriarContextoSqlite(cs);
            ctx.Database.EnsureCreated();

            var livro = new Livro("Refactoring", "Martin Fowler", "Novatec", "2ª", new DateTime(2019, 1, 1), 448);
            var u1 = new Usuario("Ana", "ana@res.test");
            var u2 = new Usuario("Bruno", "bruno@res.test");
            var u3 = new Usuario("Carla", "carla@res.test");
            ctx.Livros.Add(livro);
            ctx.Usuarios.AddRange(u1, u2, u3);
            ctx.SaveChanges();

            var ex1 = new Exemplar(livro, "EX-REF-01");
            ctx.Exemplares.Add(ex1);
            ctx.SaveChanges();

            using var uow = new UnitOfWork(ctx);
            var policies = Options.Create(new BibliotecaPoliciesOptions { MaximoRenovacoes = 2, DiasExtensaoRenovacao = 7, PrazoRetiradaReservaHoras = 48 });
            var empSvc = new EmprestimoAppService(uow, policies);
            var resSvc = new ReservaAppService(uow, policies);

            // u1 empresta único exemplar
            var emp1 = empSvc.Realizar(livro.Id, u1.Id, DateTime.Today.AddDays(7));
            Assert.Equal(StatusExemplar.Emprestado, ex1.Status);

            // u2 e u3 entram na fila de reservas (FIFO)
            var r2 = resSvc.Criar(livro.Id, u2.Id);
            var r3 = resSvc.Criar(livro.Id, u3.Id);
            Assert.Equal(StatusReserva.Pendente, r2.Status);
            Assert.Equal(StatusReserva.Pendente, r3.Status);

            // Reserva duplicada bloqueada
            Assert.Throws<InvalidOperationException>(() => resSvc.Criar(livro.Id, u2.Id));

            // Renovação de u1 bloqueada porque há reserva pendente sem outro exemplar disponível
            Assert.Throws<InvalidOperationException>(() => empSvc.Renovar(emp1.Id, "ana@res.test", isAdmin: false, usuarioIdAutenticado: u1.Id));

            // u1 devolve -> exemplar vai automaticamente para r2 (primeiro da fila)
            empSvc.Devolver(emp1.Id);
            ctx.Entry(r2).Reload();
            ctx.Entry(ex1).Reload();
            Assert.Equal(StatusReserva.DisponivelParaRetirada, r2.Status);
            Assert.Equal(ex1.Id, r2.ExemplarId);
            Assert.Equal(StatusExemplar.Reservado, ex1.Status);

            // u2 cancela -> exemplar é realocado automaticamente para r3
            resSvc.Cancelar(r2.Id, u2.Id, isAdmin: false);
            ctx.Entry(r3).Reload();
            Assert.Equal(StatusReserva.DisponivelParaRetirada, r3.Status);
            Assert.Equal(ex1.Id, r3.ExemplarId);

            // Admin converte reserva de u3 em empréstimo
            var emp3 = resSvc.Atender(r3.Id, DateTime.Today.AddDays(7));
            ctx.Entry(r3).Reload();
            Assert.Equal(StatusReserva.Atendida, r3.Status);
            Assert.Equal(u3.Id, emp3.UsuarioId);
            Assert.Equal(ex1.Id, emp3.ExemplarId);

            // Agora sem reservas pendentes, u3 pode renovar
            var ren = empSvc.Renovar(emp3.Id, "carla@res.test", isAdmin: false, usuarioIdAutenticado: u3.Id);
            Assert.Equal(DateTime.Today.AddDays(14), ren.NovaDataPrevista);

            // u2 não pode renovar empréstimo de u3 (isolamento)
            Assert.Throws<UnauthorizedAccessException>(() =>
                empSvc.Renovar(emp3.Id, "bruno@res.test", isAdmin: false, usuarioIdAutenticado: u2.Id));

            // Devolve emp3 e testa expiração idempotente de reserva
            empSvc.Devolver(emp3.Id);
            var rExpirar = resSvc.Criar(livro.Id, u1.Id);
            Assert.Equal(StatusReserva.DisponivelParaRetirada, rExpirar.Status);

            // Força data de expiração no passado
            typeof(Reserva)
                .GetField("<DataExpiracaoRetiradaUtc>k__BackingField", BindingFlags.Instance | BindingFlags.NonPublic)!
                .SetValue(rExpirar, DateTime.UtcNow.AddHours(-1));
            ctx.SaveChanges();

            var expiradas1 = resSvc.ProcessarExpiracoes(livro.Id);
            var expiradas2 = resSvc.ProcessarExpiracoes(livro.Id);
            Assert.Equal(1, expiradas1);
            Assert.Equal(0, expiradas2);

            ctx.Entry(rExpirar).Reload();
            ctx.Entry(ex1).Reload();
            Assert.Equal(StatusReserva.Expirada, rExpirar.Status);
            Assert.Equal(StatusExemplar.Disponivel, ex1.Status);
        }
        finally
        {
            SqliteConnection.ClearAllPools();
            if (File.Exists(dbPath))
                File.Delete(dbPath);
        }
    }

    [Fact]
    public void EnsureSqliteSchemaEvolved_EmBancoLegadoAlpha1_DeveCriarExemplaresEPreservarTodosOsDados()
    {
        var dbPath = Path.Combine(Path.GetTempPath(), $"biblioteca-alpha1-upgrade-{Guid.NewGuid():N}.db");
        var cs = $"Data Source={dbPath}";

        try
        {
            // Simula banco SQLite preexistente da Alpha 1 (sem Exemplares, Categorias, etc.)
            using (var conn = new SqliteConnection(cs))
            {
                conn.Open();
                using var cmd = conn.CreateCommand();
                cmd.CommandText = """
                    CREATE TABLE Livros (
                        Id INTEGER PRIMARY KEY AUTOINCREMENT,
                        Titulo TEXT NOT NULL,
                        Autor TEXT NOT NULL,
                        Editora TEXT NOT NULL,
                        Edicao TEXT NOT NULL,
                        DataPublicacao TEXT NOT NULL,
                        NumeroPaginas INTEGER NOT NULL,
                        Disponivel INTEGER NOT NULL
                    );
                    CREATE TABLE Usuarios (
                        Id INTEGER PRIMARY KEY AUTOINCREMENT,
                        Nome TEXT NOT NULL,
                        Email TEXT NOT NULL UNIQUE
                    );
                    CREATE TABLE Emprestimos (
                        Id INTEGER PRIMARY KEY AUTOINCREMENT,
                        LivroId INTEGER NOT NULL,
                        UsuarioId INTEGER NOT NULL,
                        DataEmprestimo TEXT NOT NULL,
                        DataPrevistaDevolucao TEXT NOT NULL,
                        DataDevolucao TEXT NULL,
                        Status INTEGER NOT NULL
                    );
                    CREATE TABLE AdminAccounts (
                        Id INTEGER PRIMARY KEY AUTOINCREMENT,
                        Username TEXT NOT NULL,
                        NormalizedUsername TEXT NOT NULL UNIQUE,
                        PasswordHash TEXT NOT NULL,
                        IsActive INTEGER NOT NULL,
                        CreatedAtUtc TEXT NOT NULL,
                        LastLoginAtUtc TEXT NULL
                    );
                    INSERT INTO Livros (Titulo, Autor, Editora, Edicao, DataPublicacao, NumeroPaginas, Disponivel)
                    VALUES ('Livro Disponivel', 'Autor A', 'Ed A', '1a', '2020-01-01', 200, 1);
                    INSERT INTO Livros (Titulo, Autor, Editora, Edicao, DataPublicacao, NumeroPaginas, Disponivel)
                    VALUES ('Livro Emprestado', 'Autor B', 'Ed B', '1a', '2021-01-01', 300, 0);
                    INSERT INTO Usuarios (Nome, Email) VALUES ('Leitor Legado', 'legado@test.local');
                    INSERT INTO Emprestimos (LivroId, UsuarioId, DataEmprestimo, DataPrevistaDevolucao, DataDevolucao, Status)
                    VALUES (2, 1, '2026-01-01', '2026-01-15', NULL, 0);
                    """;
                cmd.ExecuteNonQuery();
            }

            using var context = CriarContextoSqlite(cs);
            DatabaseInitializer.Initialize(context, useSqlite: true, applyMigrationsOnStartup: false, NullLogger.Instance);

            var exemplares = context.Exemplares.OrderBy(e => e.LivroId).ToList();
            Assert.Equal(2, exemplares.Count);
            Assert.Equal("EX-000001-01", exemplares[0].CodigoPatrimonial);
            Assert.Equal(StatusExemplar.Disponivel, exemplares[0].Status);
            Assert.Equal("EX-000002-01", exemplares[1].CodigoPatrimonial);
            Assert.Equal(StatusExemplar.Emprestado, exemplares[1].Status);

            var emprestimo = context.Emprestimos.Single();
            Assert.Equal(exemplares[1].Id, emprestimo.ExemplarId);
            Assert.Equal(2, context.Livros.Count());
        }
        finally
        {
            SqliteConnection.ClearAllPools();
            if (File.Exists(dbPath))
                File.Delete(dbPath);
        }
    }

    private static BibliotecaDbContext CriarContextoSqlite(string cs)
    {
        var options = new DbContextOptionsBuilder<BibliotecaDbContext>()
            .UseSqlite(cs)
            .Options;

        return new BibliotecaDbContext(options);
    }
}
