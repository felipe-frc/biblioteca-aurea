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

        Livro Atualizar(
            int id,
            string titulo,
            string autor,
            string editora,
            string edicao,
            DateTime dataPublicacao,
            int numeroPaginas);

        void Remover(int id);
    }
}
