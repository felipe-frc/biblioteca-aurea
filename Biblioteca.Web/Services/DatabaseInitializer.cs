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
    }
}
