using Biblioteca.Domain.Entities;

namespace Biblioteca.Web.Services
{
    public sealed class AdminAuthenticationResult
    {
        private AdminAuthenticationResult(AdminAuthenticationStatus status, AdminAccount? account)
        {
            Status = status;
            Account = account;
        }

        public AdminAuthenticationStatus Status { get; }

        public AdminAccount? Account { get; }

        public bool Succeeded => Status == AdminAuthenticationStatus.Succeeded;

        public static AdminAuthenticationResult Success(AdminAccount account)
        {
            return new AdminAuthenticationResult(AdminAuthenticationStatus.Succeeded, account);
        }

        public static AdminAuthenticationResult InvalidCredentials()
        {
            return new AdminAuthenticationResult(AdminAuthenticationStatus.InvalidCredentials, null);
        }

        public static AdminAuthenticationResult NotProvisioned()
        {
            return new AdminAuthenticationResult(AdminAuthenticationStatus.NotProvisioned, null);
        }
    }
}
