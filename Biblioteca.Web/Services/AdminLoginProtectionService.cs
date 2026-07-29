using Microsoft.Extensions.Caching.Memory;

namespace Biblioteca.Web.Services
{
    public class AdminLoginProtectionService : IAdminLoginProtectionService
    {
        private const int MaxTentativasFalhas = 5;
        private static readonly TimeSpan JanelaBloqueio = TimeSpan.FromMinutes(15);

        private readonly IMemoryCache _cache;

        public AdminLoginProtectionService(IMemoryCache cache)
        {
            _cache = cache;
        }

        public bool IsBlocked(string identificadorOrigem)
        {
            var cacheKey = CriarChave(identificadorOrigem);
            return _cache.TryGetValue<int>(cacheKey, out var tentativas) && tentativas >= MaxTentativasFalhas;
        }

        public void RegisterFailedAttempt(string identificadorOrigem)
        {
            var cacheKey = CriarChave(identificadorOrigem);
            var tentativasAtuais = _cache.Get<int?>(cacheKey) ?? 0;
            var novasTentativas = tentativasAtuais + 1;

            _cache.Set(cacheKey, novasTentativas, new MemoryCacheEntryOptions
            {
                AbsoluteExpirationRelativeToNow = JanelaBloqueio
            });
        }

        public void Reset(string identificadorOrigem)
        {
            _cache.Remove(CriarChave(identificadorOrigem));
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
