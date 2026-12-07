using System.Security.Claims;
using Biblioteca.Web.Services;
using Microsoft.AspNetCore.Http;
using Xunit;

namespace Biblioteca.Tests.Services;

public class SecurityHeadersMiddlewareTests
{
    [Fact]
    public async Task InvokeAsync_DeveAdicionarHeadersDeSeguranca()
    {
        var context = new DefaultHttpContext();
        context.Request.Path = "/";

        var middleware = new SecurityHeadersMiddleware(_ => Task.CompletedTask);

        await middleware.InvokeAsync(context);
        await context.Response.StartAsync();

        Assert.Equal("nosniff", context.Response.Headers["X-Content-Type-Options"]);
        Assert.Equal("DENY", context.Response.Headers["X-Frame-Options"]);
        Assert.Equal("strict-origin-when-cross-origin", context.Response.Headers["Referrer-Policy"]);
        Assert.Equal("camera=(), microphone=(), geolocation=()", context.Response.Headers["Permissions-Policy"]);
        Assert.Contains("frame-ancestors 'none'", context.Response.Headers["Content-Security-Policy"].ToString());
    }

    [Fact]
    public async Task InvokeAsync_ComUsuarioAutenticado_DeveDesabilitarCache()
    {
        var context = new DefaultHttpContext();
        context.User = new ClaimsPrincipal(
            new ClaimsIdentity(new[] { new Claim(ClaimTypes.Name, "admin") }, "cookies"));

        var middleware = new SecurityHeadersMiddleware(_ => Task.CompletedTask);

        await middleware.InvokeAsync(context);
        await context.Response.StartAsync();

        Assert.Equal("no-store, no-cache, max-age=0, private", context.Response.Headers["Cache-Control"]);
        Assert.Equal("no-cache", context.Response.Headers["Pragma"]);
        Assert.Equal("0", context.Response.Headers["Expires"]);
    }

    [Fact]
    public async Task InvokeAsync_ComRotaAdminAnonima_DeveDesabilitarCache()
    {
        var context = new DefaultHttpContext();
        context.Request.Path = "/admin/login";

        var middleware = new SecurityHeadersMiddleware(_ => Task.CompletedTask);

        await middleware.InvokeAsync(context);
        await context.Response.StartAsync();

        Assert.Equal("no-store, no-cache, max-age=0, private", context.Response.Headers["Cache-Control"]);
    }

    [Fact]
    public async Task InvokeAsync_ComRotaSwagger_DevePermitirScriptsEstilosInlineNoCsp()
    {
        var context = new DefaultHttpContext();
        context.Request.Path = "/swagger/index.html";

        var middleware = new SecurityHeadersMiddleware(_ => Task.CompletedTask);

        await middleware.InvokeAsync(context);
        await context.Response.StartAsync();

        var csp = context.Response.Headers["Content-Security-Policy"].ToString();
        Assert.Contains("script-src 'self' 'unsafe-inline'", csp);
        Assert.Contains("frame-ancestors 'none'", csp);
    }
}
