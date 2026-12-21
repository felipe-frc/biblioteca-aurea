using Microsoft.AspNetCore.Mvc;

namespace Biblioteca.Web.Services
{
    /// <summary>
    /// Protege operacoes de escrita em endpoints REST autenticados por cookie contra CSRF cross-site.
    /// </summary>
    public sealed class ApiCsrfProtectionMiddleware
    {
        private readonly RequestDelegate _next;
        private readonly ILogger<ApiCsrfProtectionMiddleware> _logger;

        public ApiCsrfProtectionMiddleware(
            RequestDelegate next,
            ILogger<ApiCsrfProtectionMiddleware> logger)
        {
            _next = next;
            _logger = logger;
        }

        public async Task InvokeAsync(HttpContext context)
        {
            if (ShouldValidate(context) && !IsSameOriginRequest(context))
            {
                _logger.LogWarning(
                    "Requisicao cross-site bloqueada na API: {Method} {Path}",
                    LogText.SingleLine(context.Request.Method),
                    LogText.SingleLine(context.Request.Path.Value));

                context.Response.StatusCode = StatusCodes.Status403Forbidden;
                context.Response.ContentType = "application/problem+json";

                await context.Response.WriteAsJsonAsync(
                    new ProblemDetails
                    {
                        Title = "Origem não autorizada.",
                        Detail = "Requisições cross-site autenticadas por cookie não são permitidas nesta API.",
                        Status = StatusCodes.Status403Forbidden
                    },
                    options: null,
                    contentType: "application/problem+json");

                return;
            }

            await _next(context);
        }

        private static bool ShouldValidate(HttpContext context)
        {
            if (!context.Request.Path.StartsWithSegments("/api", StringComparison.OrdinalIgnoreCase))
                return false;

            if (context.User.Identity?.IsAuthenticated != true)
                return false;

            return HttpMethods.IsPost(context.Request.Method) ||
                   HttpMethods.IsPut(context.Request.Method) ||
                   HttpMethods.IsPatch(context.Request.Method) ||
                   HttpMethods.IsDelete(context.Request.Method);
        }

        private static bool IsSameOriginRequest(HttpContext context)
        {
            if (context.Request.Headers.TryGetValue("Sec-Fetch-Site", out var fetchSiteValues))
            {
                var fetchSite = fetchSiteValues.ToString().Trim();
                if (string.Equals(fetchSite, "cross-site", StringComparison.OrdinalIgnoreCase))
                    return false;
            }

            var expectedOrigin = $"{context.Request.Scheme}://{context.Request.Host}";

            if (context.Request.Headers.TryGetValue("Origin", out var originValues))
            {
                var origin = originValues.ToString().Trim();
                if (string.IsNullOrEmpty(origin) || string.Equals(origin, "null", StringComparison.OrdinalIgnoreCase))
                    return false;

                return OriginsMatch(origin, expectedOrigin);
            }

            if (context.Request.Headers.TryGetValue("Referer", out var refererValues))
            {
                var referer = refererValues.ToString().Trim();
                if (!Uri.TryCreate(referer, UriKind.Absolute, out var refererUri))
                    return false;

                var refererOrigin = refererUri.GetLeftPart(UriPartial.Authority);
                return OriginsMatch(refererOrigin, expectedOrigin);
            }

            return true;
        }

        private static bool OriginsMatch(string candidateOrigin, string expectedOrigin)
        {
            if (!Uri.TryCreate(candidateOrigin, UriKind.Absolute, out var candidateUri) ||
                !Uri.TryCreate(expectedOrigin, UriKind.Absolute, out var expectedUri))
            {
                return false;
            }

            return string.Equals(candidateUri.Scheme, expectedUri.Scheme, StringComparison.OrdinalIgnoreCase) &&
                   string.Equals(candidateUri.Host, expectedUri.Host, StringComparison.OrdinalIgnoreCase) &&
                   candidateUri.Port == expectedUri.Port;
        }
    }
}
