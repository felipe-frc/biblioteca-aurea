using Biblioteca.Domain.Entities;

namespace Biblioteca.Web.Services
{
    public interface IEmprestimoAppService
    {
        Emprestimo Realizar(int livroId, int usuarioId, DateTime dataPrevistaDevolucao);

        Emprestimo RealizarPorExemplar(int exemplarId, int usuarioId, DateTime dataPrevistaDevolucao)
            => throw new NotSupportedException();

        void Devolver(int emprestimoId);

        RenovacaoEmprestimo Renovar(
            int emprestimoId,
            string realizadoPor,
            bool isAdmin,
            int? usuarioIdAutenticado = null)
            => throw new NotSupportedException();
    }
}
