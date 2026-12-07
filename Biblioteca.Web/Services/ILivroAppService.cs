using Biblioteca.Domain.Entities;

namespace Biblioteca.Web.Services
{
    public interface ILivroAppService
    {
        Livro Criar(
            string titulo,
            string autor,
            string editora,
            string edicao,
            DateTime dataPublicacao,
            int numeroPaginas);

        Livro Criar(
            string titulo,
            string autor,
            string editora,
            string edicao,
            DateTime dataPublicacao,
            int numeroPaginas,
            string? subtitulo,
            string? isbn10,
            string? isbn13,
            string? sinopse,
            string? idioma,
            string? capaUrl,
            IReadOnlyCollection<int>? categoriaIds)
            => Criar(titulo, autor, editora, edicao, dataPublicacao, numeroPaginas);

        Livro Atualizar(
            int id,
            string titulo,
            string autor,
            string editora,
            string edicao,
            DateTime dataPublicacao,
            int numeroPaginas);

        Livro Atualizar(
            int id,
            string titulo,
            string autor,
            string editora,
            string edicao,
            DateTime dataPublicacao,
            int numeroPaginas,
            string? subtitulo,
            string? isbn10,
            string? isbn13,
            string? sinopse,
            string? idioma,
            string? capaUrl,
            IReadOnlyCollection<int>? categoriaIds)
            => Atualizar(id, titulo, autor, editora, edicao, dataPublicacao, numeroPaginas);

        void Remover(int id);
    }
}
