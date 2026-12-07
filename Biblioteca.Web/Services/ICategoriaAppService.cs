using Biblioteca.Domain.Entities;

namespace Biblioteca.Web.Services
{
    public interface ICategoriaAppService
    {
        Categoria Criar(string nome, string? descricao = null);

        Categoria Atualizar(int id, string nome, string? descricao = null);

        void Remover(int id);
    }
}
