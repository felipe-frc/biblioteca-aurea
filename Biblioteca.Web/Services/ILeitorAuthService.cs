using Biblioteca.Domain.Entities;

namespace Biblioteca.Web.Services
{
    public interface ILeitorAuthService
    {
        LeitorAccount ProvisionarAcesso(int usuarioId, string password);

        LeitorAccount AlterarStatusAcesso(int usuarioId, bool ativo);

        LeitorAuthenticationResult Authenticate(string email, string password);

        void AlterarSenha(int usuarioId, string senhaAtual, string novaSenha);
    }
}
