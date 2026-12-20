using Biblioteca.Web.Services;
using Microsoft.Extensions.Caching.Memory;
using Xunit;

namespace Biblioteca.Tests.Services;

public class CatalogoCacheVersionServiceTests
{
    [Fact]
    public async Task ConcurrentInvalidations_NeverReuseAnOlderCacheNamespace()
    {
        using var cache = new MemoryCache(new MemoryCacheOptions());
        var service = new CatalogoCacheVersionService();
        const int workers = 8, iterations = 1000;
        using var start = new Barrier(workers);
        var observation = new object();
        long previous = service.GetCurrentVersion();
        var regressions = 0;
        var tasks = Enumerable.Range(0, workers).Select(_ => Task.Factory.StartNew(() =>
        {
            start.SignalAndWait();
            for (var i = 0; i < iterations; i++)
            {
                service.Invalidate();
                lock (observation)
                {
                    var current = service.GetCurrentVersion();
                    if (current < previous) regressions++;
                    previous = current;
                }
            }
        }, CancellationToken.None, TaskCreationOptions.LongRunning, TaskScheduler.Default)).ToArray();
        await Task.WhenAll(tasks);
        var final = service.GetCurrentVersion();
        Assert.True(regressions == 0,
            $"Cache namespace decreased {regressions} times; final version {final}/{1 + workers * iterations}.");
        Assert.Equal(1L + workers * iterations, final);
    }
}
