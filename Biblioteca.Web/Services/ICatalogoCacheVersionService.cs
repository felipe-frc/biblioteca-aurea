namespace Biblioteca.Web.Services
{
    public interface ICatalogoCacheVersionService
    {
        long GetCurrentVersion();

        void Invalidate();
    }
}
