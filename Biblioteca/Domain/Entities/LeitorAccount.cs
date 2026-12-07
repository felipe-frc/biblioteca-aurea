namespace Biblioteca.Domain.Entities
{
    public class LeitorAccount
    {
        public const int EmailMaxLength = 254;
        public const int PasswordHashMaxLength = 512;

        public int Id { get; private set; }

        public int UsuarioId { get; private set; }

        public Usuario Usuario { get; private set; } = default!;

        public string EmailNormalized { get; private set; } = string.Empty;

        public string PasswordHash { get; private set; } = string.Empty;

        public bool IsActive { get; private set; }

        public DateTime CreatedAtUtc { get; private set; }

        public DateTime? LastLoginAtUtc { get; private set; }

        protected LeitorAccount()
        {
        }

        public LeitorAccount(int usuarioId, string email, string passwordHash)
        {
            if (usuarioId <= 0)
                throw new ArgumentOutOfRangeException(nameof(usuarioId), "O ID do usuário deve ser maior que zero.");

            AtualizarEmail(email);
            AtualizarSenhaHash(passwordHash);

            UsuarioId = usuarioId;
            IsActive = true;
            CreatedAtUtc = DateTime.UtcNow;
        }

        public void AtualizarEmail(string email)
        {
            if (string.IsNullOrWhiteSpace(email))
                throw new ArgumentException("O e-mail do leitor é obrigatório.", nameof(email));

            var normalized = email.Trim().ToUpperInvariant();
            if (normalized.Length > EmailMaxLength)
                throw new ArgumentException($"O e-mail deve ter no máximo {EmailMaxLength} caracteres.", nameof(email));

            EmailNormalized = normalized;
        }

        public void AtualizarSenhaHash(string passwordHash)
        {
            if (string.IsNullOrWhiteSpace(passwordHash))
                throw new ArgumentException("O hash da senha é obrigatório.", nameof(passwordHash));

            var trimmed = passwordHash.Trim();
            if (trimmed.Length > PasswordHashMaxLength)
                throw new ArgumentException($"O hash da senha deve ter no máximo {PasswordHashMaxLength} caracteres.", nameof(passwordHash));

            PasswordHash = trimmed;
        }

        public void RegistrarLoginComSucesso()
        {
            LastLoginAtUtc = DateTime.UtcNow;
        }

        public void Ativar()
        {
            IsActive = true;
        }

        public void Desativar()
        {
            IsActive = false;
        }
    }
}
