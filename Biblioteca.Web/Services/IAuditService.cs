namespace Biblioteca.Web.Services
{
    public interface IAuditService
    {
        void Record(
            string operationType,
            string entityName,
            string? entityId,
            string outcome,
            string? summary = null);
    }
}
