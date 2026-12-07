using Biblioteca.Web.Data;
using Microsoft.Extensions.Diagnostics.HealthChecks;

namespace Biblioteca.Web.Services
{
    public sealed class DatabaseHealthCheck : IHealthCheck
    {
        private readonly BibliotecaDbContext _context;
        private readonly ILogger<DatabaseHealthCheck> _logger;

        public DatabaseHealthCheck(
            BibliotecaDbContext context,
            ILogger<DatabaseHealthCheck> logger)
        {
            _context = context;
            _logger = logger;
        }

        public async Task<HealthCheckResult> CheckHealthAsync(
            HealthCheckContext context,
            CancellationToken cancellationToken = default)
        {
            try
            {
                var canConnect = await _context.Database.CanConnectAsync(cancellationToken);

                return canConnect
                    ? HealthCheckResult.Healthy()
                    : HealthCheckResult.Unhealthy();
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Falha na verificacao de prontidao do banco de dados.");
                return HealthCheckResult.Unhealthy();
            }
        }
    }
}
