namespace Biblioteca.Web.Services
{
    public interface IAdminAuthService
    {
        AdminAuthenticationResult Authenticate(string username, string password);
    }
}
