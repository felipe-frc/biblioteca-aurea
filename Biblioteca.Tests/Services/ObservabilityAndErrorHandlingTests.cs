using System.Text.Json;
using Biblioteca.Web.Services;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Xunit;

namespace Biblioteca.Tests.Services;

public class ObservabilityAndErrorHandlingTests
{
    [Fact]
    public async Task RequestCorrelationMiddleware_ComHeaderValido_DevePreservarCorrelationId()
    {
        var context = new DefaultHttpContext();
        context.Request.Headers[RequestCorrelationMiddleware.HeaderName] = "req-abc-123.45";

        var middleware = new RequestCorrelationMiddleware(_ => Task.CompletedTask);
        await middleware.InvokeAsync(context);

        Assert.Equal("req-abc-123.45", context.TraceIdentifier);
        Assert.Equal("req-abc-123.45", context.Response.Headers[RequestCorrelationMiddleware.HeaderName]);
    }

    [Fact]
    public async Task RequestCorrelationMiddleware_ComHeaderInvalido_DeveIgnorarEGerarCorrelationIdSeguro()
    {
        var context = new DefaultHttpContext();
        context.TraceIdentifier = "trace-safe-01";
        context.Request.Headers[RequestCorrelationMiddleware.HeaderName] = "invalido\r\n<script>";

        var middleware = new RequestCorrelationMiddleware(_ => Task.CompletedTask);
        await middleware.InvokeAsync(context);

        Assert.Equal("trace-safe-01", context.TraceIdentifier);
        Assert.Equal("trace-safe-01", context.Response.Headers[RequestCorrelationMiddleware.HeaderName]);
    }

    [Fact]
    public async Task GlobalExceptionHandler_ParaRotaApi_DeveRetornarProblemDetails500SemVazarDetalhes()
    {
        var services = new ServiceCollection()
            .AddLogging()
            .BuildServiceProvider();

        var context = new DefaultHttpContext
        {
            RequestServices = services,
            TraceIdentifier = "corr-500-test"
        };
        context.Request.Method = "GET";
        context.Request.Path = "/api/v1/livros";
        context.Response.Body = new MemoryStream();
        context.Features.Set<IExceptionHandlerPathFeature>(new ExceptionHandlerFeature
        {
            Path = "/api/v1/livros",
            Error = new InvalidOperationException("Segredo interno SQL Server XYZ")
        });

        await GlobalExceptionHandler.HandleAsync(context);

        Assert.Equal(StatusCodes.Status500InternalServerError, context.Response.StatusCode);
        Assert.StartsWith("application/problem+json", context.Response.ContentType);
        Assert.Equal("corr-500-test", context.Response.Headers[RequestCorrelationMiddleware.HeaderName]);

        context.Response.Body.Position = 0;
        var body = await new StreamReader(context.Response.Body).ReadToEndAsync();
        using var json = JsonDocument.Parse(body);

        Assert.Equal(500, json.RootElement.GetProperty("status").GetInt32());
        Assert.Equal("Erro interno no servidor.", json.RootElement.GetProperty("title").GetString());
        Assert.Equal("corr-500-test", json.RootElement.GetProperty("correlationId").GetString());
        Assert.DoesNotContain("Segredo interno", body);
    }

    [Fact]
    public async Task GlobalExceptionHandler_ParaRotaMvc_DeveRedirecionarParaHomeError()
    {
        var services = new ServiceCollection()
            .AddLogging()
            .BuildServiceProvider();

        var context = new DefaultHttpContext
        {
            RequestServices = services,
            TraceIdentifier = "corr-mvc-500"
        };
        context.Request.Method = "GET";
        context.Request.Path = "/Catalogo";
        context.Features.Set<IExceptionHandlerPathFeature>(new ExceptionHandlerFeature
        {
            Path = "/Catalogo",
            Error = new Exception("Falha interna")
        });

        await GlobalExceptionHandler.HandleAsync(context);

        Assert.Equal(StatusCodes.Status302Found, context.Response.StatusCode);
        Assert.Equal("/Home/Error", context.Response.Headers.Location.ToString());
    }
}
