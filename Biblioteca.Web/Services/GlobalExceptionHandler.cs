using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;

namespace Biblioteca.Web.Services
{
    public static class GlobalExceptionHandler
    {
        public static async Task HandleAsync(HttpContext context)
        {
            var exceptionFeature = context.Features.Get<IExceptionHandlerPathFeature>();
            var logger = context.RequestServices
                .GetRequiredService<ILoggerFactory>()
                .CreateLogger("GlobalExceptionHandler");

            if (exceptionFeature?.Error is not null)
            {
                logger.LogError(
                    exceptionFeature.Error,
                    "Excecao nao tratada em {Method} {Path} (CorrelationId: {CorrelationId})",
                    LogText.SingleLine(context.Request.Method),
                    LogText.SingleLine(exceptionFeature.Path),
                    context.TraceIdentifier);
            }

            if (context.Request.Path.StartsWithSegments("/api", StringComparison.OrdinalIgnoreCase))
            {
                context.Response.Clear();
                context.Response.StatusCode = StatusCodes.Status500InternalServerError;
                context.Response.ContentType = "application/problem+json";
                context.Response.Headers[RequestCorrelationMiddleware.HeaderName] = context.TraceIdentifier;

                var problem = new ProblemDetails
                {
                    Title = "Erro interno no servidor.",
                    Detail = "Ocorreu um erro inesperado ao processar a requisição.",
                    Status = StatusCodes.Status500InternalServerError,
                    Instance = context.Request.Path
                };

                problem.Extensions["correlationId"] = context.TraceIdentifier;

                await context.Response.WriteAsJsonAsync(
                    problem,
                    options: null,
                    contentType: "application/problem+json");
                return;
            }

            context.Response.Redirect("/Home/Error");
        }
    }
}
