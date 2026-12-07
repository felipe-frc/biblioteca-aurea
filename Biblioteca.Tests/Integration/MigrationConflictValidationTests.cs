using Biblioteca.Web.Data;
using Biblioteca.Web.Services;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace Biblioteca.Tests.Integration;

public class MigrationConflictValidationTests
{
    [Fact]
    public void EnsureNoConflictingActiveLoans_ComEmprestimosAtivosDuplicadosPreexistentes_DeveAbortarSemAlterarDados()
    {
        var dbPath = Path.Combine(Path.GetTempPath(), $"biblioteca-mig-conflict-{Guid.NewGuid():N}.db");
        var connectionString = $"Data Source={dbPath}";

        try
        {
            // Cria esquema legado SEM o indice unico filtrado UX_Emprestimos_LivroId_Ativo
            using (var conn = new SqliteConnection(connectionString))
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
                    INSERT INTO Livros (Titulo, Autor, Editora, Edicao, DataPublicacao, NumeroPaginas, Disponivel)
                    VALUES ('Clean Code', 'Robert C. Martin', 'Alta Books', '1a', '2008-08-01', 425, 0);
                    INSERT INTO Usuarios (Nome, Email) VALUES ('Usuario 1', 'u1@test.local');
                    INSERT INTO Usuarios (Nome, Email) VALUES ('Usuario 2', 'u2@test.local');
                    INSERT INTO Emprestimos (LivroId, UsuarioId, DataEmprestimo, DataPrevistaDevolucao, DataDevolucao, Status)
                    VALUES (1, 1, '2026-01-01', '2026-01-10', NULL, 1);
                    INSERT INTO Emprestimos (LivroId, UsuarioId, DataEmprestimo, DataPrevistaDevolucao, DataDevolucao, Status)
                    VALUES (1, 2, '2026-01-02', '2026-01-12', NULL, 1);
                    """;
                cmd.ExecuteNonQuery();
            }

            var options = new DbContextOptionsBuilder<BibliotecaDbContext>()
                .UseSqlite(connectionString)
                .Options;

            using var context = new BibliotecaDbContext(options);

            var ex = Assert.Throws<InvalidOperationException>(() =>
                DatabaseInitializer.EnsureNoConflictingActiveLoans(context, NullLogger.Instance));

            Assert.Contains("LivroId=1 (2 ativos)", ex.Message);
            Assert.Contains("UX_Emprestimos_LivroId_Ativo", ex.Message);

            // Garante que nenhum registro foi excluido ou alterado
            Assert.Equal(2, context.Emprestimos.Count(e => e.LivroId == 1 && e.DataDevolucao == null));
        }
        finally
        {
            SqliteConnection.ClearAllPools();
            if (File.Exists(dbPath))
                File.Delete(dbPath);
        }
    }

    [Fact]
    public void EnsureNoConflictingActiveLoans_ComHistoricoDevolvidoEUmAtivo_DevePermitirMigration()
    {
        var dbPath = Path.Combine(Path.GetTempPath(), $"biblioteca-mig-clean-{Guid.NewGuid():N}.db");
        var connectionString = $"Data Source={dbPath}";

        try
        {
            using (var conn = new SqliteConnection(connectionString))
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
                    INSERT INTO Livros (Titulo, Autor, Editora, Edicao, DataPublicacao, NumeroPaginas, Disponivel)
                    VALUES ('Clean Code', 'Robert C. Martin', 'Alta Books', '1a', '2008-08-01', 425, 0);
                    INSERT INTO Usuarios (Nome, Email) VALUES ('Usuario 1', 'u1@test.local');
                    INSERT INTO Usuarios (Nome, Email) VALUES ('Usuario 2', 'u2@test.local');
                    INSERT INTO Emprestimos (LivroId, UsuarioId, DataEmprestimo, DataPrevistaDevolucao, DataDevolucao, Status)
                    VALUES (1, 1, '2026-01-01', '2026-01-10', '2026-01-05', 2);
                    INSERT INTO Emprestimos (LivroId, UsuarioId, DataEmprestimo, DataPrevistaDevolucao, DataDevolucao, Status)
                    VALUES (1, 2, '2026-01-06', '2026-01-15', NULL, 1);
                    """;
                cmd.ExecuteNonQuery();
            }

            var options = new DbContextOptionsBuilder<BibliotecaDbContext>()
                .UseSqlite(connectionString)
                .Options;

            using var context = new BibliotecaDbContext(options);

            var exception = Record.Exception(() =>
                DatabaseInitializer.EnsureNoConflictingActiveLoans(context, NullLogger.Instance));

            Assert.Null(exception);
            Assert.Equal(2, context.Emprestimos.Count());
        }
        finally
        {
            SqliteConnection.ClearAllPools();
            if (File.Exists(dbPath))
                File.Delete(dbPath);
        }
    }
}
