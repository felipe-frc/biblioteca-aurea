namespace Biblioteca.Web.Services
{
    public interface IAdminAuthService
    {
        AdminAuthenticationResult Authenticate(string username, string password);

        void AlterarSenha(string username, string senhaAtual, string novaSenha)
        {
            throw new NotSupportedException();
        }
    }
}
