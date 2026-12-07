using Serilog.Context;

namespace Biblioteca.Web.Services
{
    public sealed class RequestCorrelationMiddleware
    {
        public const string HeaderName = "X-Correlation-ID";
        private const int MaxHeaderLength = 64;

        private readonly RequestDelegate _next;

        public RequestCorrelationMiddleware(RequestDelegate next)
        {
            _next = next;
        }

        public async Task InvokeAsync(HttpContext context)
        {
            var correlationId = ResolveCorrelationId(context);

            context.TraceIdentifier = correlationId;
            context.Response.Headers[HeaderName] = correlationId;

            using (LogContext.PushProperty("CorrelationId", correlationId))
            {
                await _next(context);
            }
        }

        private static string ResolveCorrelationId(HttpContext context)
        {
            if (context.Request.Headers.TryGetValue(HeaderName, out var values))
            {
                var candidate = values.ToString().Trim();
                if (!string.IsNullOrEmpty(candidate) &&
                    candidate.Length <= MaxHeaderLength &&
                    candidate.All(ch => char.IsLetterOrDigit(ch) || ch is '-' or '_' or '.'))
                {
                    return candidate;
                }
            }

            return string.IsNullOrWhiteSpace(context.TraceIdentifier)
                ? Guid.NewGuid().ToString("N")
                : context.TraceIdentifier;
        }
    }
}
