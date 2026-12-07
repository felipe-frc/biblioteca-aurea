using Biblioteca.Web.Data;
using Microsoft.EntityFrameworkCore;

namespace Biblioteca.Web.Services
{
    public static class DatabaseInitializer
    {
        public static bool ShouldApplyMigrationsOnStartup(
            IConfiguration configuration,
            IHostEnvironment environment)
        {
            var configured = configuration.GetValue<bool?>("Database:ApplyMigrationsOnStartup");
            if (configured.HasValue)
                return configured.Value;

            return environment.IsDevelopment();
        }

        public static void Initialize(
            BibliotecaDbContext context,
            bool useSqlite,
            bool applyMigrationsOnStartup,
            ILogger logger)
        {
            if (useSqlite)
            {
                context.Database.EnsureCreated();
                EnsureSqliteSchemaEvolved(context, logger);
                return;
            }

            if (applyMigrationsOnStartup)
            {
                if (context.Database.IsRelational())
                {
                    var pendingMigrations = context.Database.GetPendingMigrations().ToList();
                    var appliedMigrations = context.Database.GetAppliedMigrations().ToList();

                    if (appliedMigrations.Count > 0 &&
                        pendingMigrations.Any(m => m.Contains("AddUniqueActiveEmprestimoIndex", StringComparison.OrdinalIgnoreCase)))
                    {
                        EnsureNoConflictingActiveLoans(context, logger);
                    }
                }

                logger.LogInformation("Aplicando migrations pendentes no banco de dados configurado.");
                context.Database.Migrate();
                return;
            }

            if (context.Database.IsRelational())
            {
                var pendingMigrations = context.Database.GetPendingMigrations().ToList();
                if (pendingMigrations.Count > 0)
                {
                    logger.LogWarning(
                        "Existem {PendingCount} migration(s) pendente(s) no banco de dados ({Migrations}). Execute a rotina controlada de migrations ou habilite Database:ApplyMigrationsOnStartup explicitamente.",
                        pendingMigrations.Count,
                        string.Join(", ", pendingMigrations));
                }
            }
        }

        public static void EnsureNoConflictingActiveLoans(
            BibliotecaDbContext context,
            ILogger logger)
        {
            var conflicts = context.Emprestimos
                .AsNoTracking()
                .Where(e => e.DataDevolucao == null)
                .GroupBy(e => e.LivroId)
                .Where(g => g.Count() > 1)
                .Select(g => new { LivroId = g.Key, TotalAtivos = g.Count() })
                .OrderBy(x => x.LivroId)
                .ToList();

            if (conflicts.Count == 0)
                return;

            var summary = string.Join(
                ", ",
                conflicts.Select(c => $"LivroId={c.LivroId} ({c.TotalAtivos} ativos)"));

            logger.LogError(
                "Migration abortada: encontrados emprestimos ativos duplicados que conflitam com UX_Emprestimos_LivroId_Ativo ({Conflicts}). Resolva manualmente antes de aplicar a migration.",
                summary);

            throw new InvalidOperationException(
                $"Nao e possivel aplicar a migration UX_Emprestimos_LivroId_Ativo pois existem emprestimos ativos conflitantes ({summary}). Regularize os registros manualmente sem exclusao automatica.");
        }

        public static void EnsureSqliteSchemaEvolved(
            BibliotecaDbContext context,
            ILogger logger)
        {
            if (!context.Database.IsSqlite())
                return;

            var connection = context.Database.GetDbConnection();
            var shouldClose = connection.State != System.Data.ConnectionState.Open;
            if (shouldClose)
                connection.Open();

            try
            {
                if (SqliteTableExists(connection, "Exemplares"))
                    return;

                logger.LogInformation("Evoluindo esquema SQLite local preexistente para a estrutura v4 sem remover dados existentes.");

                AddSqliteColumnIfMissing(connection, "Livros", "Subtitulo", "TEXT NULL");
                AddSqliteColumnIfMissing(connection, "Livros", "Isbn10", "TEXT NULL");
                AddSqliteColumnIfMissing(connection, "Livros", "Isbn13", "TEXT NULL");
                AddSqliteColumnIfMissing(connection, "Livros", "Sinopse", "TEXT NULL");
                AddSqliteColumnIfMissing(connection, "Livros", "Idioma", "TEXT NULL");
                AddSqliteColumnIfMissing(connection, "Livros", "CapaUrl", "TEXT NULL");
                AddSqliteColumnIfMissing(connection, "Livros", "DataCadastroUtc", "TEXT NOT NULL DEFAULT '2026-01-01 00:00:00'");

                AddSqliteColumnIfMissing(connection, "Emprestimos", "ExemplarId", "INTEGER NULL");
                AddSqliteColumnIfMissing(connection, "Emprestimos", "QuantidadeRenovacoes", "INTEGER NOT NULL DEFAULT 0");

                ExecuteNonQuery(connection, """
                    CREATE TABLE IF NOT EXISTS Exemplares (
                        Id INTEGER PRIMARY KEY AUTOINCREMENT,
                        LivroId INTEGER NOT NULL,
                        CodigoPatrimonial TEXT NOT NULL,
                        Localizacao TEXT NULL,
                        EstadoConservacao TEXT NULL,
                        Status INTEGER NOT NULL,
                        DataCadastroUtc TEXT NOT NULL,
                        FOREIGN KEY (LivroId) REFERENCES Livros (Id) ON DELETE RESTRICT
                    );
                    CREATE UNIQUE INDEX IF NOT EXISTS UX_Exemplares_CodigoPatrimonial ON Exemplares (CodigoPatrimonial);
                    CREATE INDEX IF NOT EXISTS IX_Exemplares_LivroId_Status ON Exemplares (LivroId, Status);

                    CREATE TABLE IF NOT EXISTS Categorias (
                        Id INTEGER PRIMARY KEY AUTOINCREMENT,
                        Nome TEXT NOT NULL,
                        NomeNormalizado TEXT NOT NULL,
                        Descricao TEXT NULL,
                        DataCadastroUtc TEXT NOT NULL
                    );
                    CREATE UNIQUE INDEX IF NOT EXISTS UX_Categorias_NomeNormalizado ON Categorias (NomeNormalizado);

                    CREATE TABLE IF NOT EXISTS LivroCategorias (
                        LivroId INTEGER NOT NULL,
                        CategoriaId INTEGER NOT NULL,
                        PRIMARY KEY (LivroId, CategoriaId),
                        FOREIGN KEY (LivroId) REFERENCES Livros (Id) ON DELETE CASCADE,
                        FOREIGN KEY (CategoriaId) REFERENCES Categorias (Id) ON DELETE RESTRICT
                    );
                    CREATE INDEX IF NOT EXISTS IX_LivroCategorias_CategoriaId ON LivroCategorias (CategoriaId);

                    CREATE TABLE IF NOT EXISTS RenovacoesEmprestimo (
                        Id INTEGER PRIMARY KEY AUTOINCREMENT,
                        EmprestimoId INTEGER NOT NULL,
                        DataRenovacaoUtc TEXT NOT NULL,
                        DataPrevistaAnterior TEXT NOT NULL,
                        NovaDataPrevista TEXT NOT NULL,
                        RealizadoPor TEXT NOT NULL,
                        FOREIGN KEY (EmprestimoId) REFERENCES Emprestimos (Id) ON DELETE RESTRICT
                    );
                    CREATE INDEX IF NOT EXISTS IX_RenovacoesEmprestimo_EmprestimoId ON RenovacoesEmprestimo (EmprestimoId);

                    CREATE TABLE IF NOT EXISTS Reservas (
                        Id INTEGER PRIMARY KEY AUTOINCREMENT,
                        LivroId INTEGER NOT NULL,
                        UsuarioId INTEGER NOT NULL,
                        ExemplarId INTEGER NULL,
                        Status INTEGER NOT NULL,
                        DataCriacaoUtc TEXT NOT NULL,
                        DataDisponibilizacaoUtc TEXT NULL,
                        DataExpiracaoRetiradaUtc TEXT NULL,
                        DataConclusaoUtc TEXT NULL,
                        FOREIGN KEY (LivroId) REFERENCES Livros (Id) ON DELETE RESTRICT,
                        FOREIGN KEY (UsuarioId) REFERENCES Usuarios (Id) ON DELETE RESTRICT,
                        FOREIGN KEY (ExemplarId) REFERENCES Exemplares (Id) ON DELETE RESTRICT
                    );
                    CREATE INDEX IF NOT EXISTS IX_Reservas_Fila ON Reservas (LivroId, Status, DataCriacaoUtc, Id);
                    CREATE UNIQUE INDEX IF NOT EXISTS UX_Reservas_Livro_Usuario_Ativa ON Reservas (LivroId, UsuarioId) WHERE Status IN (0, 1);
                    CREATE UNIQUE INDEX IF NOT EXISTS UX_Reservas_Exemplar_Reservado ON Reservas (ExemplarId) WHERE ExemplarId IS NOT NULL AND Status = 1;

                    CREATE TABLE IF NOT EXISTS LeitorAccounts (
                        Id INTEGER PRIMARY KEY AUTOINCREMENT,
                        UsuarioId INTEGER NOT NULL,
                        EmailNormalized TEXT NOT NULL,
                        PasswordHash TEXT NOT NULL,
                        IsActive INTEGER NOT NULL,
                        CreatedAtUtc TEXT NOT NULL,
                        LastLoginAtUtc TEXT NULL,
                        FOREIGN KEY (UsuarioId) REFERENCES Usuarios (Id) ON DELETE RESTRICT
                    );
                    CREATE UNIQUE INDEX IF NOT EXISTS UX_LeitorAccounts_UsuarioId ON LeitorAccounts (UsuarioId);
                    CREATE UNIQUE INDEX IF NOT EXISTS UX_LeitorAccounts_EmailNormalized ON LeitorAccounts (EmailNormalized);

                    CREATE TABLE IF NOT EXISTS AuditLogs (
                        Id INTEGER PRIMARY KEY AUTOINCREMENT,
                        OperationType TEXT NOT NULL,
                        OccurredAtUtc TEXT NOT NULL,
                        ActorIdentifier TEXT NULL,
                        ActorRole TEXT NULL,
                        EntityName TEXT NOT NULL,
                        EntityId TEXT NULL,
                        CorrelationId TEXT NULL,
                        Outcome TEXT NOT NULL,
                        Summary TEXT NULL
                    );
                    CREATE INDEX IF NOT EXISTS IX_AuditLogs_OccurredAtUtc ON AuditLogs (OccurredAtUtc);
                    CREATE INDEX IF NOT EXISTS IX_AuditLogs_Entity ON AuditLogs (EntityName, EntityId);
                    CREATE INDEX IF NOT EXISTS IX_AuditLogs_OperationType ON AuditLogs (OperationType);

                    INSERT INTO Exemplares (LivroId, CodigoPatrimonial, Status, DataCadastroUtc)
                    SELECT
                        l.Id,
                        'EX-' || printf('%06d', l.Id) || '-01',
                        CASE WHEN l.Disponivel = 1 THEN 0 ELSE 1 END,
                        CURRENT_TIMESTAMP
                    FROM Livros l
                    WHERE NOT EXISTS (SELECT 1 FROM Exemplares ex WHERE ex.LivroId = l.Id);

                    UPDATE Emprestimos
                    SET ExemplarId = (
                        SELECT MIN(ex.Id) FROM Exemplares ex WHERE ex.LivroId = Emprestimos.LivroId
                    )
                    WHERE ExemplarId IS NULL;

                    DROP INDEX IF EXISTS UX_Emprestimos_LivroId_Ativo;
                    CREATE INDEX IF NOT EXISTS IX_Emprestimos_ExemplarId ON Emprestimos (ExemplarId);
                    CREATE UNIQUE INDEX IF NOT EXISTS UX_Emprestimos_ExemplarId_Ativo ON Emprestimos (ExemplarId) WHERE DataDevolucao IS NULL AND ExemplarId IS NOT NULL;
                    CREATE UNIQUE INDEX IF NOT EXISTS UX_Livros_Isbn10 ON Livros (Isbn10) WHERE Isbn10 IS NOT NULL;
                    CREATE UNIQUE INDEX IF NOT EXISTS UX_Livros_Isbn13 ON Livros (Isbn13) WHERE Isbn13 IS NOT NULL;
                    """);
            }
            finally
            {
                if (shouldClose)
                    connection.Close();
            }
        }

        private static bool SqliteTableExists(System.Data.Common.DbConnection connection, string tableName)
        {
            using var cmd = connection.CreateCommand();
            cmd.CommandText = "SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' AND name = $name;";
            var param = cmd.CreateParameter();
            param.ParameterName = "$name";
            param.Value = tableName;
            cmd.Parameters.Add(param);
            return Convert.ToInt32(cmd.ExecuteScalar()) > 0;
        }

        private static void AddSqliteColumnIfMissing(
            System.Data.Common.DbConnection connection,
            string tableName,
            string columnName,
            string columnDefinition)
        {
            using var checkCmd = connection.CreateCommand();
            checkCmd.CommandText = $"PRAGMA table_info({tableName});";
            var exists = false;
            using (var reader = checkCmd.ExecuteReader())
            {
                while (reader.Read())
                {
                    if (string.Equals(reader.GetString(1), columnName, StringComparison.OrdinalIgnoreCase))
                    {
                        exists = true;
                        break;
                    }
                }
            }

            if (!exists)
                ExecuteNonQuery(connection, $"ALTER TABLE {tableName} ADD COLUMN {columnName} {columnDefinition};");
        }

        private static void ExecuteNonQuery(System.Data.Common.DbConnection connection, string sql)
        {
            using var cmd = connection.CreateCommand();
            cmd.CommandText = sql;
            cmd.ExecuteNonQuery();
        }
    }
}
