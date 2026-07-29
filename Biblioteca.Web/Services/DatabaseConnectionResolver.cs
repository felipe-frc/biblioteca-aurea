using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Hosting;

namespace Biblioteca.Web.Services
{
    public static class DatabaseConnectionResolver
    {
        private const string DefaultDevelopmentDatabaseFileName = "biblioteca-dev.db";
        private const string PlaceholderPrefix = "CONFIGURE_A_CONNECTION_STRING";
        private const string SamplePrefix = "SUA_";

        public static DatabaseConnectionSettings Resolve(
            IConfiguration configuration,
            IHostEnvironment environment)
        {
            var configuredConnectionString = configuration.GetConnectionString("DefaultConnection");

            if (IsPlaceholderOrMissing(configuredConnectionString))
                return ResolveDevelopmentFallbackOrThrow(environment);

            var trimmedConnectionString = configuredConnectionString!.Trim();

            if (!UseSqlite(trimmedConnectionString) && !IsValidSqlServerConnectionString(trimmedConnectionString))
            {
                if (environment.IsDevelopment())
                    return CreateDevelopmentSqliteSettings(environment);

                throw new InvalidOperationException(
                    "A connection string 'DefaultConnection' esta invalida. Defina um valor real em User Secrets, variaveis de ambiente ou configuracao do ambiente.");
            }

            return new DatabaseConnectionSettings(
                trimmedConnectionString,
                UseSqlite(trimmedConnectionString));
        }

        public static bool UseSqlite(string connectionString)
        {
            return connectionString.Contains(".db", StringComparison.OrdinalIgnoreCase) ||
                   connectionString.StartsWith("Data Source=", StringComparison.OrdinalIgnoreCase);
        }

        private static bool IsPlaceholderOrMissing(string? connectionString)
        {
            return string.IsNullOrWhiteSpace(connectionString) ||
                   connectionString.Trim().StartsWith(PlaceholderPrefix, StringComparison.OrdinalIgnoreCase) ||
                   connectionString.Trim().StartsWith(SamplePrefix, StringComparison.OrdinalIgnoreCase);
        }

        private static bool IsValidSqlServerConnectionString(string connectionString)
        {
            try
            {
                _ = new SqlConnectionStringBuilder(connectionString);
                return true;
            }
            catch (ArgumentException)
            {
                return false;
            }
        }

        private static DatabaseConnectionSettings ResolveDevelopmentFallbackOrThrow(IHostEnvironment environment)
        {
            if (!environment.IsDevelopment())
            {
                throw new InvalidOperationException(
                    "A connection string 'DefaultConnection' nao foi configurada. Defina um valor real em User Secrets, variaveis de ambiente ou configuracao do ambiente.");
            }

            return CreateDevelopmentSqliteSettings(environment);
        }

        private static DatabaseConnectionSettings CreateDevelopmentSqliteSettings(IHostEnvironment environment)
        {
            var sqlitePath = Path.Combine(environment.ContentRootPath, DefaultDevelopmentDatabaseFileName);
            return new DatabaseConnectionSettings(
                $"Data Source={sqlitePath}",
                useSqlite: true);
        }
    }
}
