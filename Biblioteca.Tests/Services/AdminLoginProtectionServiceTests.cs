using Biblioteca.Web.Services;
using Microsoft.Extensions.Caching.Memory;
using Xunit;

namespace Biblioteca.Tests.Services;

public class AdminLoginProtectionServiceTests
{
    [Fact]
    public void IsBlocked_DeveRetornarFalse_QuandoNaoHaFalhasRegistradas()
    {
        var service = CriarService();

        var blocked = service.IsBlocked("127.0.0.1");

        Assert.False(blocked);
    }

    [Fact]
    public void RegisterFailedAttempt_DeveBloquearAposTerceiraTentativa()
    {
        var service = CriarService();

        for (var i = 0; i < 2; i++)
        {
            service.RegisterFailedAttempt("127.0.0.1");
        }

        Assert.False(service.IsBlocked("127.0.0.1"));

        service.RegisterFailedAttempt("127.0.0.1");

        Assert.True(service.IsBlocked("127.0.0.1"));
    }

    [Fact]
    public void Reset_DeveRemoverBloqueioDaOrigem()
    {
        var service = CriarService();

        for (var i = 0; i < 3; i++)
        {
            service.RegisterFailedAttempt("127.0.0.1");
        }

        Assert.True(service.IsBlocked("127.0.0.1"));

        service.Reset("127.0.0.1");

        Assert.False(service.IsBlocked("127.0.0.1"));
    }

    private static AdminLoginProtectionService CriarService()
    {
        return new AdminLoginProtectionService(new MemoryCache(new MemoryCacheOptions()));
    }
}
