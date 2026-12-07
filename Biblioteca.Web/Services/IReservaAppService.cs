using Biblioteca.Domain.Entities;

namespace Biblioteca.Web.Services
{
    public interface IReservaAppService
    {
        Reserva Criar(int livroId, int usuarioId);

        void Cancelar(int reservaId, int? usuarioIdSolicitante, bool isAdmin);

        Emprestimo Atender(int reservaId, DateTime? dataPrevistaDevolucao = null);

        int ProcessarExpiracoes(int? livroId = null);
    }
}
