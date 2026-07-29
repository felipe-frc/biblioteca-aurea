namespace Biblioteca.Web.Services
{
    public interface IAdminLoginProtectionService
    {
        bool IsBlocked(string identificadorOrigem);

        void RegisterFailedAttempt(string identificadorOrigem);

        void Reset(string identificadorOrigem);
    }
}
