namespace Biblioteca.Web.Services
{
    public class CatalogoCacheVersionService : ICatalogoCacheVersionService
    {
        private long _version = 1;

        public long GetCurrentVersion() => Interlocked.Read(ref _version);

        public void Invalidate() => Interlocked.Increment(ref _version);
    }
}
