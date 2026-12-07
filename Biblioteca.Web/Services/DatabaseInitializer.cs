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
    }
}
