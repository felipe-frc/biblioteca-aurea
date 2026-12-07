namespace Biblioteca.Domain.Entities
{
    public class Categoria
    {
        public const int NomeMaxLength = 80;
        public const int DescricaoMaxLength = 300;

        public int Id { get; private set; }

        public string Nome { get; private set; } = string.Empty;

        public string NomeNormalizado { get; private set; } = string.Empty;

        public string? Descricao { get; private set; }

        public DateTime DataCadastroUtc { get; private set; }

        public ICollection<LivroCategoria> LivroCategorias { get; private set; } = new List<LivroCategoria>();

        protected Categoria()
        {
        }

        public Categoria(string nome, string? descricao = null)
        {
            Atualizar(nome, descricao);
            DataCadastroUtc = DateTime.UtcNow;
        }

        public void Atualizar(string nome, string? descricao = null)
        {
            if (string.IsNullOrWhiteSpace(nome))
                throw new ArgumentException("O nome da categoria é obrigatório.", nameof(nome));

            var nomeTratado = nome.Trim();
            if (nomeTratado.Length > NomeMaxLength)
                throw new ArgumentException($"O nome da categoria deve ter no máximo {NomeMaxLength} caracteres.", nameof(nome));

            string? descricaoTratada = null;
            if (!string.IsNullOrWhiteSpace(descricao))
            {
                descricaoTratada = descricao.Trim();
                if (descricaoTratada.Length > DescricaoMaxLength)
                    throw new ArgumentException($"A descrição da categoria deve ter no máximo {DescricaoMaxLength} caracteres.", nameof(descricao));
            }

            Nome = nomeTratado;
            NomeNormalizado = nomeTratado.ToUpperInvariant();
            Descricao = descricaoTratada;
        }
    }
}
