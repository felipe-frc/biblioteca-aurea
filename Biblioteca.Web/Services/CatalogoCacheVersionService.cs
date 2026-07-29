using Microsoft.Extensions.Caching.Memory;

namespace Biblioteca.Web.Services
{
    public class CatalogoCacheVersionService : ICatalogoCacheVersionService
    {
        private const string CacheVersionKey = "catalogo-publico:version";

        private readonly IMemoryCache _cache;

        public CatalogoCacheVersionService(IMemoryCache cache)
        {
            _cache = cache;
        }

        public long GetCurrentVersion()
        {
            return _cache.GetOrCreate(CacheVersionKey, entry =>
            {
                entry.Priority = CacheItemPriority.NeverRemove;
                return 1L;
            });
        }

        public void Invalidate()
        {
            var nextVersion = GetCurrentVersion() + 1;
            _cache.Set(CacheVersionKey, nextVersion, new MemoryCacheEntryOptions
            {
                Priority = CacheItemPriority.NeverRemove
            });
        }
    }
}
