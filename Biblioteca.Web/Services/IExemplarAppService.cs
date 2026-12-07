using Biblioteca.Domain.Entities;
using Biblioteca.Domain.Enums;

namespace Biblioteca.Web.Services
{
    public interface IExemplarAppService
    {
        Exemplar Criar(
            int livroId,
            string codigoPatrimonial,
            string? localizacao = null,
            string? estadoConservacao = null,
            StatusExemplar statusInicial = StatusExemplar.Disponivel);

        Exemplar Atualizar(int id, string? localizacao, string? estadoConservacao);

        Exemplar AlterarStatus(int id, StatusExemplar novoStatus);
    }
}
