using Biblioteca.Domain.Entities;
using Biblioteca.Web.Data.UnitOfWork;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace Biblioteca.Web.Services
{
    public class AdminAuthService : IAdminAuthService
    {
        private readonly IUnitOfWork _unitOfWork;
        private readonly IPasswordHasher<AdminAccount> _passwordHasher;

        public AdminAuthService(
            IUnitOfWork unitOfWork,
            IPasswordHasher<AdminAccount> passwordHasher)
        {
            _unitOfWork = unitOfWork;
            _passwordHasher = passwordHasher;
        }

        public AdminAuthenticationResult Authenticate(string username, string password)
        {
            if (!_unitOfWork.AdminAccounts.Query().Any())
                return AdminAuthenticationResult.NotProvisioned();

            if (string.IsNullOrWhiteSpace(username) || string.IsNullOrWhiteSpace(password))
                return AdminAuthenticationResult.InvalidCredentials();

            var normalizedUsername = username.Trim().ToUpperInvariant();

            var account = _unitOfWork.AdminAccounts
                .Query()
                .FirstOrDefault(a => a.NormalizedUsername == normalizedUsername && a.IsActive);

            if (account is null)
                return AdminAuthenticationResult.InvalidCredentials();

            var verificationResult = _passwordHasher.VerifyHashedPassword(account, account.PasswordHash, password);

            if (verificationResult == PasswordVerificationResult.Failed)
                return AdminAuthenticationResult.InvalidCredentials();

            if (verificationResult == PasswordVerificationResult.SuccessRehashNeeded)
            {
                account.AtualizarSenhaHash(_passwordHasher.HashPassword(account, password));
            }

            account.RegistrarLoginComSucesso();
            _unitOfWork.AdminAccounts.Update(account);
            _unitOfWork.SaveChanges();

            return AdminAuthenticationResult.Success(account);
        }
    }
}
