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

        public void AlterarSenha(string username, string senhaAtual, string novaSenha)
        {
            if (string.IsNullOrWhiteSpace(username))
                throw new InvalidOperationException("Conta administrativa não encontrada.");

            var normalizedUsername = username.Trim().ToUpperInvariant();
            var account = _unitOfWork.AdminAccounts
                .Query()
                .FirstOrDefault(a => a.NormalizedUsername == normalizedUsername && a.IsActive)
                ?? throw new InvalidOperationException("Conta administrativa não encontrada ou inativa.");

            var verification = _passwordHasher.VerifyHashedPassword(account, account.PasswordHash, senhaAtual ?? string.Empty);
            if (verification == PasswordVerificationResult.Failed)
                throw new InvalidOperationException("A senha atual informada está incorreta.");

            LeitorAuthService.ValidarForcaSenha(novaSenha);

            account.AtualizarSenhaHash(_passwordHasher.HashPassword(account, novaSenha));
            _unitOfWork.AdminAccounts.Update(account);
            _unitOfWork.SaveChanges();
        }
    }
}
