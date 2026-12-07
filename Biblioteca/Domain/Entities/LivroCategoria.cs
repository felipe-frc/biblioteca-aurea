namespace Biblioteca.Domain.Entities
{
    public class LivroCategoria
    {
        public int LivroId { get; private set; }

        public Livro Livro { get; private set; } = default!;

        public int CategoriaId { get; private set; }

        public Categoria Categoria { get; private set; } = default!;

        protected LivroCategoria()
        {
        }

        public LivroCategoria(int livroId, int categoriaId)
        {
            if (livroId <= 0)
                throw new ArgumentOutOfRangeException(nameof(livroId));

            if (categoriaId <= 0)
                throw new ArgumentOutOfRangeException(nameof(categoriaId));

            LivroId = livroId;
            CategoriaId = categoriaId;
        }
    }
}
