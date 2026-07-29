using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace Biblioteca.Web.Data
{
    public class BibliotecaDbContextFactory : IDesignTimeDbContextFactory<BibliotecaDbContext>
    {
        public BibliotecaDbContext CreateDbContext(string[] args)
        {
            var optionsBuilder = new DbContextOptionsBuilder<BibliotecaDbContext>();
            var connectionString =
                Environment.GetEnvironmentVariable("ConnectionStrings__DefaultConnection") ??
                "Server=(localdb)\\MSSQLLocalDB;Database=BibliotecaAureaDesignTime;Trusted_Connection=True;TrustServerCertificate=True;";

            var usarSqlite =
                connectionString.Contains(".db", StringComparison.OrdinalIgnoreCase) ||
                connectionString.StartsWith("Data Source=", StringComparison.OrdinalIgnoreCase);

            if (usarSqlite)
            {
                optionsBuilder.UseSqlite(connectionString);
            }
            else
            {
                optionsBuilder.UseSqlServer(connectionString);
            }

            return new BibliotecaDbContext(optionsBuilder.Options);
        }
    }
}
