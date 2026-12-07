using System.Security.Claims;
using Biblioteca.Web.Services;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace Biblioteca.Tests.Services;

public class ApiCsrfProtectionMiddlewareTests
{
    [Fact]
    public async Task InvokeAsync_PostApiAutenticadoComOrigemCrossSite_DeveRetornar403()
    {
        var nextChamado = false;
        var middleware = new ApiCsrfProtectionMiddleware(
            _ =>
            {
                nextChamado = true;
                return Task.CompletedTask;
            },
            NullLogger<ApiCsrfProtectionMiddleware>.Instance);

        var context = CriarContextoAutenticado("POST", "/api/v1/livros");
        context.Request.Headers["Origin"] = "https://atacante.example.com";

        await middleware.InvokeAsync(context);

        Assert.False(nextChamado);
        Assert.Equal(StatusCodes.Status403Forbidden, context.Response.StatusCode);
        Assert.StartsWith("application/problem+json", context.Response.ContentType);
    }

    [Fact]
    public async Task InvokeAsync_DeleteApiAutenticadoComSecFetchSiteCrossSite_DeveRetornar403()
    {
        var nextChamado = false;
        var middleware = new ApiCsrfProtectionMiddleware(
            _ =>
            {
                nextChamado = true;
                return Task.CompletedTask;
            },
            NullLogger<ApiCsrfProtectionMiddleware>.Instance);

        var context = CriarContextoAutenticado("DELETE", "/api/v1/livros/1");
        context.Request.Headers["Sec-Fetch-Site"] = "cross-site";

        await middleware.InvokeAsync(context);

        Assert.False(nextChamado);
        Assert.Equal(StatusCodes.Status403Forbidden, context.Response.StatusCode);
    }

    [Fact]
    public async Task InvokeAsync_PutApiAutenticadoComRefererCrossSite_DeveRetornar403()
    {
        var nextChamado = false;
        var middleware = new ApiCsrfProtectionMiddleware(
            _ =>
            {
                nextChamado = true;
                return Task.CompletedTask;
            },
            NullLogger<ApiCsrfProtectionMiddleware>.Instance);

        var context = CriarContextoAutenticado("PUT", "/api/v1/livros/1");
        context.Request.Headers["Referer"] = "https://site-externo.example.com/ataque";

        await middleware.InvokeAsync(context);

        Assert.False(nextChamado);
        Assert.Equal(StatusCodes.Status403Forbidden, context.Response.StatusCode);
    }

    [Fact]
    public async Task InvokeAsync_PostApiAutenticadoMesmaOrigem_DevePermitir()
    {
        var nextChamado = false;
        var middleware = new ApiCsrfProtectionMiddleware(
            _ =>
            {
                nextChamado = true;
                return Task.CompletedTask;
            },
            NullLogger<ApiCsrfProtectionMiddleware>.Instance);

        var context = CriarContextoAutenticado("POST", "/api/v1/livros");
        context.Request.Headers["Origin"] = "https://biblioteca.local";
        context.Request.Headers["Sec-Fetch-Site"] = "same-origin";

        await middleware.InvokeAsync(context);

        Assert.True(nextChamado);
        Assert.Equal(StatusCodes.Status200OK, context.Response.StatusCode);
    }

    [Fact]
    public async Task InvokeAsync_GetApiAutenticadoComOrigemExterna_DevePermitir()
    {
        var nextChamado = false;
        var middleware = new ApiCsrfProtectionMiddleware(
            _ =>
            {
                nextChamado = true;
                return Task.CompletedTask;
            },
            NullLogger<ApiCsrfProtectionMiddleware>.Instance);

        var context = CriarContextoAutenticado("GET", "/api/v1/livros");
        context.Request.Headers["Origin"] = "https://cliente.example.com";

        await middleware.InvokeAsync(context);

        Assert.True(nextChamado);
    }

    private static DefaultHttpContext CriarContextoAutenticado(string method, string path)
    {
        var context = new DefaultHttpContext();
        context.Request.Method = method;
        context.Request.Scheme = "https";
        context.Request.Host = new HostString("biblioteca.local");
        context.Request.Path = path;
        context.Response.Body = new MemoryStream();
        context.User = new ClaimsPrincipal(
            new ClaimsIdentity(
                new[]
                {
                    new Claim(ClaimTypes.Name, "admin"),
                    new Claim(ClaimTypes.Role, "Administrador")
                },
                "Cookies"));

        return context;
    }
}
