using Biblioteca.Domain.Entities;
using Biblioteca.Web.Data.UnitOfWork;
using Microsoft.AspNetCore.Identity;

namespace Biblioteca.Web.Services
{
    public class AdminBootstrapService : IAdminBootstrapService
    {
        private const int MinimumPasswordLength = 12;

        private readonly IConfiguration _configuration;
        private readonly IUnitOfWork _unitOfWork;
        private readonly IPasswordHasher<AdminAccount> _passwordHasher;
        private readonly ILogger<AdminBootstrapService> _logger;

        public AdminBootstrapService(
            IConfiguration configuration,
            IUnitOfWork unitOfWork,
            IPasswordHasher<AdminAccount> passwordHasher,
            ILogger<AdminBootstrapService> logger)
        {
            _configuration = configuration;
            _unitOfWork = unitOfWork;
            _passwordHasher = passwordHasher;
            _logger = logger;
        }

        public void EnsureSeeded()
        {
            if (_unitOfWork.AdminAccounts.Query().Any())
                return;

            var username = _configuration["BootstrapAdmin:Username"];
            var password = _configuration["BootstrapAdmin:Password"];

            if (string.IsNullOrWhiteSpace(username) || string.IsNullOrWhiteSpace(password))
            {
                _logger.LogWarning(
                    "Nenhum administrador foi provisionado. Configure BootstrapAdmin:Username e BootstrapAdmin:Password para criar o primeiro acesso.");
                return;
            }

            EnsureBootstrapPasswordIsStrong(password);

            var account = new AdminAccount(
                username,
                passwordHash: string.Empty.PadLeft(1, 'x'));

            account.AtualizarSenhaHash(_passwordHasher.HashPassword(account, password));

            _unitOfWork.AdminAccounts.Add(account);
            _unitOfWork.SaveChanges();

            _logger.LogInformation("Conta administrativa inicial provisionada com sucesso.");
        }

        private static void EnsureBootstrapPasswordIsStrong(string password)
        {
            var trimmedPassword = password.Trim();

            if (trimmedPassword.Length < MinimumPasswordLength)
                throw new InvalidOperationException(
                    $"BootstrapAdmin:Password deve ter pelo menos {MinimumPasswordLength} caracteres.");

            if (!trimmedPassword.Any(char.IsUpper))
                throw new InvalidOperationException(
                    "BootstrapAdmin:Password deve conter pelo menos uma letra maiuscula.");

            if (!trimmedPassword.Any(char.IsLower))
                throw new InvalidOperationException(
                    "BootstrapAdmin:Password deve conter pelo menos uma letra minuscula.");

            if (!trimmedPassword.Any(char.IsDigit))
                throw new InvalidOperationException(
                    "BootstrapAdmin:Password deve conter pelo menos um numero.");

            if (trimmedPassword.All(char.IsLetterOrDigit))
                throw new InvalidOperationException(
                    "BootstrapAdmin:Password deve conter pelo menos um caractere especial.");
        }
    }
}
