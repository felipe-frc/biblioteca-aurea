using System.Security.Claims;

namespace Biblioteca.Web.Services
{
    public class SecurityHeadersMiddleware
    {
        private static readonly string[] PublicAssetPaths = ["/assets", "/css", "/js", "/fonts", "/images", "/lib"];
        private readonly RequestDelegate _next;

        public SecurityHeadersMiddleware(RequestDelegate next)
        {
            _next = next;
        }

        public async Task InvokeAsync(HttpContext context)
        {
            ApplySecurityHeaders(context);

            context.Response.OnStarting(() =>
            {
                ApplySecurityHeaders(context);
                return Task.CompletedTask;
            });

            await _next(context);
        }

        private static void ApplySecurityHeaders(HttpContext context)
        {
            var headers = context.Response.Headers;

            headers["X-Content-Type-Options"] = "nosniff";
            headers["X-Frame-Options"] = "DENY";
            headers["Referrer-Policy"] = "strict-origin-when-cross-origin";
            headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()";
            headers["Content-Security-Policy"] =
                context.Request.Path.StartsWithSegments("/swagger", StringComparison.OrdinalIgnoreCase)
                    ? "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; object-src 'none'"
                    : "default-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; object-src 'none'";

            if (RequiresNoIndex(context))
                headers["X-Robots-Tag"] = "noindex, nofollow";

            if (RequiresNoStore(context))
            {
                headers["Cache-Control"] = "no-store, no-cache, max-age=0, private";
                headers["Pragma"] = "no-cache";
                headers["Expires"] = "0";
            }
        }

        private static bool RequiresNoIndex(HttpContext context)
        {
            if (context.User.Identity?.IsAuthenticated == true)
                return true;

            var path = context.Request.Path.Value?.TrimEnd('/') ?? "";
            if (path.Equals("", StringComparison.OrdinalIgnoreCase) ||
                path.Equals("/Home", StringComparison.OrdinalIgnoreCase) ||
                path.Equals("/Home/Index", StringComparison.OrdinalIgnoreCase) ||
                path.Equals("/Catalogo", StringComparison.OrdinalIgnoreCase) ||
                path.Equals("/Catalogo/Index", StringComparison.OrdinalIgnoreCase))
                return context.Request.Query.Count != 0;

            return !PublicAssetPaths.Any(prefix => context.Request.Path.StartsWithSegments(prefix, StringComparison.OrdinalIgnoreCase));
        }

        private static bool RequiresNoStore(HttpContext context)
        {
            if (context.User.Identity?.IsAuthenticated == true)
                return true;

            return context.Request.Path.StartsWithSegments("/admin", StringComparison.OrdinalIgnoreCase);
        }
    }
}
