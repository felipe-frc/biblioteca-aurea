using System.Security.Claims;
using Biblioteca.Domain.Entities;
using Biblioteca.Web.Data;

namespace Biblioteca.Web.Services
{
    public sealed class AuditService : IAuditService
    {
        private readonly BibliotecaDbContext _context;
        private readonly IHttpContextAccessor _httpContextAccessor;

        public AuditService(
            BibliotecaDbContext context,
            IHttpContextAccessor httpContextAccessor)
        {
            _context = context;
            _httpContextAccessor = httpContextAccessor;
        }

        public void Record(
            string operationType,
            string entityName,
            string? entityId,
            string outcome,
            string? summary = null)
        {
            var httpContext = _httpContextAccessor.HttpContext;
            var actorIdentifier = httpContext?.User?.Identity?.IsAuthenticated == true
                ? httpContext.User.Identity.Name
                : null;
            var actorRole = httpContext?.User?.FindFirstValue(ClaimTypes.Role);
            var correlationId = httpContext?.TraceIdentifier;

            var log = new AuditLog(
                operationType: operationType,
                entityName: entityName,
                entityId: entityId,
                outcome: outcome,
                actorIdentifier: actorIdentifier,
                actorRole: actorRole,
                correlationId: correlationId,
                summary: summary);

            _context.AuditLogs.Add(log);
            _context.SaveChanges();
        }
    }
}
