using Biblioteca.Web.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;

namespace Biblioteca.Web.Data
{
    public class BibliotecaDbContextFactory : IDesignTimeDbContextFactory<BibliotecaDbContext>
    {
        public BibliotecaDbContext CreateDbContext(string[] args)
        {
            var optionsBuilder = new DbContextOptionsBuilder<BibliotecaDbContext>();
            var contentRootPath = Directory.GetCurrentDirectory();

            var configuration = new ConfigurationBuilder()
                .SetBasePath(contentRootPath)
                .AddJsonFile("appsettings.json", optional: true)
                .AddJsonFile("appsettings.Development.json", optional: true)
                .AddEnvironmentVariables()
                .Build();

            var environment = new DesignTimeHostEnvironment(contentRootPath);
            var databaseConnection = DatabaseConnectionResolver.Resolve(configuration, environment);
            var connectionString = databaseConnection.ConnectionString;

            if (databaseConnection.UseSqlite)
            {
                optionsBuilder.UseSqlite(connectionString);
            }
            else
            {
                optionsBuilder.UseSqlServer(connectionString);
            }

            return new BibliotecaDbContext(optionsBuilder.Options);
        }

        private sealed class DesignTimeHostEnvironment : IHostEnvironment
        {
            public DesignTimeHostEnvironment(string contentRootPath)
            {
                EnvironmentName = Environments.Development;
                ApplicationName = typeof(BibliotecaDbContextFactory).Assembly.GetName().Name ?? "Biblioteca.Web";
                ContentRootPath = contentRootPath;
                ContentRootFileProvider = new PhysicalFileProvider(contentRootPath);
            }

            public string EnvironmentName { get; set; }

            public string ApplicationName { get; set; }

            public string ContentRootPath { get; set; }

            public IFileProvider ContentRootFileProvider { get; set; }
        }
    }
}
