using Microsoft.Extensions.Caching.Memory;

namespace Biblioteca.Web.Services
{
    public class AdminLoginProtectionService : IAdminLoginProtectionService
    {
        private const int MaxTentativasFalhas = 3;
        private static readonly TimeSpan JanelaBloqueio = TimeSpan.FromMinutes(15);

        private readonly IMemoryCache _cache;
        private readonly object _syncRoot = new();

        public AdminLoginProtectionService(IMemoryCache cache)
        {
            _cache = cache;
        }

        public bool IsBlocked(string identificadorOrigem)
        {
            var cacheKey = CriarChave(identificadorOrigem);
            lock (_syncRoot)
            {
                return _cache.TryGetValue<int>(cacheKey, out var tentativas) && tentativas >= MaxTentativasFalhas;
            }
        }

        public void RegisterFailedAttempt(string identificadorOrigem)
        {
            var cacheKey = CriarChave(identificadorOrigem);
            lock (_syncRoot)
            {
                var tentativasAtuais = _cache.Get<int?>(cacheKey) ?? 0;
                var novasTentativas = tentativasAtuais + 1;

                _cache.Set(cacheKey, novasTentativas, new MemoryCacheEntryOptions
                {
                    AbsoluteExpirationRelativeToNow = JanelaBloqueio
                });
            }
        }

        public void Reset(string identificadorOrigem)
        {
            lock (_syncRoot)
            {
                _cache.Remove(CriarChave(identificadorOrigem));
            }
        }

        private static string CriarChave(string identificadorOrigem)
        {
            var valorNormalizado = string.IsNullOrWhiteSpace(identificadorOrigem)
                ? "desconhecido"
                : identificadorOrigem.Trim();

            return $"admin-login:{valorNormalizado}";
        }
    }
}
