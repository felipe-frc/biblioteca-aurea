using Biblioteca.Domain.Entities;

namespace Biblioteca.Web.Services
{
    public sealed class LeitorAuthenticationResult
    {
        private LeitorAuthenticationResult(bool succeeded, LeitorAccount? account)
        {
            Succeeded = succeeded;
            Account = account;
        }

        public bool Succeeded { get; }

        public LeitorAccount? Account { get; }

        public static LeitorAuthenticationResult Success(LeitorAccount account) => new(true, account);

        public static LeitorAuthenticationResult Failed() => new(false, null);
    }
}
