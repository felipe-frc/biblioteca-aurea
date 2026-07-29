namespace Biblioteca.Domain.Entities
{
    public class AdminAccount
    {
        public const int UsernameMaxLength = 64;
        public const int PasswordHashMaxLength = 512;

        public int Id { get; private set; }

        public string Username { get; private set; } = string.Empty;

        public string NormalizedUsername { get; private set; } = string.Empty;

        public string PasswordHash { get; private set; } = string.Empty;

        public bool IsActive { get; private set; }

        public DateTime CreatedAtUtc { get; private set; }

        public DateTime? LastLoginAtUtc { get; private set; }

        protected AdminAccount()
        {
        }

        public AdminAccount(string username, string passwordHash)
        {
            AtualizarCredenciais(username, passwordHash);
            IsActive = true;
            CreatedAtUtc = DateTime.UtcNow;
        }

        public void AtualizarSenhaHash(string passwordHash)
        {
            ValidarPasswordHash(passwordHash);
            PasswordHash = passwordHash.Trim();
        }

        public void RegistrarLoginComSucesso()
        {
            LastLoginAtUtc = DateTime.UtcNow;
        }

        public void Desativar()
        {
            IsActive = false;
        }

        private void AtualizarCredenciais(string username, string passwordHash)
        {
            ValidarUsername(username);
            ValidarPasswordHash(passwordHash);

            Username = username.Trim();
            NormalizedUsername = username.Trim().ToUpperInvariant();
            PasswordHash = passwordHash.Trim();
        }

        private static void ValidarUsername(string username)
        {
            if (string.IsNullOrWhiteSpace(username))
                throw new ArgumentException("O usuario administrador e obrigatorio.", nameof(username));

            if (username.Trim().Length > UsernameMaxLength)
                throw new ArgumentException(
                    $"O usuario administrador deve ter no maximo {UsernameMaxLength} caracteres.",
                    nameof(username));
        }

        private static void ValidarPasswordHash(string passwordHash)
        {
            if (string.IsNullOrWhiteSpace(passwordHash))
                throw new ArgumentException("O hash da senha e obrigatorio.", nameof(passwordHash));

            if (passwordHash.Trim().Length > PasswordHashMaxLength)
                throw new ArgumentException(
                    $"O hash da senha deve ter no maximo {PasswordHashMaxLength} caracteres.",
                    nameof(passwordHash));
        }
    }
}
