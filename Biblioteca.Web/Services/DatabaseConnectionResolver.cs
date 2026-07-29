using Microsoft.Extensions.Hosting;

namespace Biblioteca.Web.Services
{
    public static class DatabaseConnectionResolver
    {
        private const string DefaultDevelopmentDatabaseFileName = "biblioteca-dev.db";
        private const string PlaceholderPrefix = "CONFIGURE_A_CONNECTION_STRING";

        public static DatabaseConnectionSettings Resolve(
            IConfiguration configuration,
            IHostEnvironment environment)
        {
            var configuredConnectionString = configuration.GetConnectionString("DefaultConnection");

            if (IsPlaceholderOrMissing(configuredConnectionString))
            {
                if (!environment.IsDevelopment())
                {
                    throw new InvalidOperationException(
                        "A connection string 'DefaultConnection' nao foi configurada. Defina um valor real em User Secrets, variaveis de ambiente ou configuracao do ambiente.");
                }

                var sqlitePath = Path.Combine(environment.ContentRootPath, DefaultDevelopmentDatabaseFileName);
                return new DatabaseConnectionSettings(
                    $"Data Source={sqlitePath}",
                    useSqlite: true);
            }

            return new DatabaseConnectionSettings(
                configuredConnectionString!.Trim(),
                UseSqlite(configuredConnectionString));
        }

        public static bool UseSqlite(string connectionString)
        {
            return connectionString.Contains(".db", StringComparison.OrdinalIgnoreCase) ||
                   connectionString.StartsWith("Data Source=", StringComparison.OrdinalIgnoreCase);
        }

        private static bool IsPlaceholderOrMissing(string? connectionString)
        {
            return string.IsNullOrWhiteSpace(connectionString) ||
                   connectionString.Trim().StartsWith(PlaceholderPrefix, StringComparison.OrdinalIgnoreCase);
        }
    }
}
