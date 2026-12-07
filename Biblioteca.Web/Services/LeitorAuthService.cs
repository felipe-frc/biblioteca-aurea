using Biblioteca.Domain.Entities;
using Biblioteca.Web.Constants;
using Biblioteca.Web.Data.UnitOfWork;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace Biblioteca.Web.Services
{
    public sealed class LeitorAuthService : ILeitorAuthService
    {
        private const int MinimumPasswordLength = 12;

        private readonly IUnitOfWork _unitOfWork;
        private readonly IPasswordHasher<LeitorAccount> _passwordHasher;
        private readonly IAuditService? _auditService;

        public LeitorAuthService(
            IUnitOfWork unitOfWork,
            IPasswordHasher<LeitorAccount> passwordHasher,
            IAuditService? auditService = null)
        {
            _unitOfWork = unitOfWork;
            _passwordHasher = passwordHasher;
            _auditService = auditService;
        }

        public LeitorAccount ProvisionarAcesso(int usuarioId, string password)
        {
            var usuario = _unitOfWork.Usuarios.GetById(usuarioId)
                ?? throw new InvalidOperationException(Messages.ErroUsuarioNaoEncontrado);

            ValidarForcaSenha(password);

            var contaExistente = _unitOfWork.LeitorAccounts
                .Query()
                .FirstOrDefault(a => a.UsuarioId == usuarioId);

            if (contaExistente is not null)
            {
                contaExistente.AtualizarEmail(usuario.Email);
                contaExistente.AtualizarSenhaHash(_passwordHasher.HashPassword(contaExistente, password));
                contaExistente.Ativar();
                _unitOfWork.LeitorAccounts.Update(contaExistente);
                _unitOfWork.SaveChanges();
                _auditService?.Record("LeitorAccount.AtualizarAcesso", nameof(LeitorAccount), contaExistente.Id.ToString(), "Success", $"UsuarioId={usuarioId}");
                return contaExistente;
            }

            var novaConta = new LeitorAccount(usuarioId, usuario.Email, "placeholder");
            novaConta.AtualizarSenhaHash(_passwordHasher.HashPassword(novaConta, password));

            _unitOfWork.LeitorAccounts.Add(novaConta);
            _unitOfWork.SaveChanges();
            _auditService?.Record("LeitorAccount.Provisionar", nameof(LeitorAccount), novaConta.Id.ToString(), "Success", $"UsuarioId={usuarioId}");

            return novaConta;
        }

        public LeitorAccount AlterarStatusAcesso(int usuarioId, bool ativo)
        {
            var conta = _unitOfWork.LeitorAccounts
                .Query()
                .FirstOrDefault(a => a.UsuarioId == usuarioId)
                ?? throw new InvalidOperationException("Conta de acesso do leitor não encontrada.");

            if (ativo)
                conta.Ativar();
            else
                conta.Desativar();

            _unitOfWork.LeitorAccounts.Update(conta);
            _unitOfWork.SaveChanges();
            _auditService?.Record("LeitorAccount.AlterarStatus", nameof(LeitorAccount), conta.Id.ToString(), "Success", $"Ativo={ativo}");

            return conta;
        }

        public LeitorAuthenticationResult Authenticate(string email, string password)
        {
            if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(password))
                return LeitorAuthenticationResult.Failed();

            var normalizedEmail = email.Trim().ToUpperInvariant();

            var conta = _unitOfWork.LeitorAccounts
                .Query()
                .Include(a => a.Usuario)
                .FirstOrDefault(a => a.EmailNormalized == normalizedEmail && a.IsActive);

            if (conta is null)
                return LeitorAuthenticationResult.Failed();

            var verification = _passwordHasher.VerifyHashedPassword(conta, conta.PasswordHash, password);
            if (verification == PasswordVerificationResult.Failed)
                return LeitorAuthenticationResult.Failed();

            if (verification == PasswordVerificationResult.SuccessRehashNeeded)
            {
                conta.AtualizarSenhaHash(_passwordHasher.HashPassword(conta, password));
            }

            conta.RegistrarLoginComSucesso();
            _unitOfWork.LeitorAccounts.Update(conta);
            _unitOfWork.SaveChanges();

            return LeitorAuthenticationResult.Success(conta);
        }

        public void AlterarSenha(int usuarioId, string senhaAtual, string novaSenha)
        {
            var conta = _unitOfWork.LeitorAccounts
                .Query()
                .FirstOrDefault(a => a.UsuarioId == usuarioId && a.IsActive)
                ?? throw new InvalidOperationException("Conta de acesso do leitor não encontrada ou inativa.");

            var verification = _passwordHasher.VerifyHashedPassword(conta, conta.PasswordHash, senhaAtual ?? string.Empty);
            if (verification == PasswordVerificationResult.Failed)
                throw new InvalidOperationException("A senha atual informada está incorreta.");

            ValidarForcaSenha(novaSenha);

            conta.AtualizarSenhaHash(_passwordHasher.HashPassword(conta, novaSenha));
            _unitOfWork.LeitorAccounts.Update(conta);
            _unitOfWork.SaveChanges();
            _auditService?.Record("LeitorAccount.AlterarSenha", nameof(LeitorAccount), conta.Id.ToString(), "Success", $"UsuarioId={usuarioId}");
        }

        public static void ValidarForcaSenha(string? password)
        {
            if (string.IsNullOrWhiteSpace(password))
                throw new ArgumentException($"A senha deve ter pelo menos {MinimumPasswordLength} caracteres.", nameof(password));

            var trimmed = password.Trim();

            if (trimmed.Length < MinimumPasswordLength)
                throw new ArgumentException($"A senha deve ter pelo menos {MinimumPasswordLength} caracteres.", nameof(password));

            if (!trimmed.Any(char.IsUpper))
                throw new ArgumentException("A senha deve conter pelo menos uma letra maiúscula.", nameof(password));

            if (!trimmed.Any(char.IsLower))
                throw new ArgumentException("A senha deve conter pelo menos uma letra minúscula.", nameof(password));

            if (!trimmed.Any(char.IsDigit))
                throw new ArgumentException("A senha deve conter pelo menos um número.", nameof(password));

            if (trimmed.All(char.IsLetterOrDigit))
                throw new ArgumentException("A senha deve conter pelo menos um caractere especial.", nameof(password));
        }
    }
}
