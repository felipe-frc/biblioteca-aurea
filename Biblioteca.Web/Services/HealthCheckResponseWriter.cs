using System.Text.Json;
using Microsoft.Extensions.Diagnostics.HealthChecks;

namespace Biblioteca.Web.Services
{
    public static class HealthCheckResponseWriter
    {
        private static readonly JsonSerializerOptions SerializerOptions = new()
        {
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase
        };

        public static Task WriteResponse(HttpContext context, HealthReport report)
        {
            context.Response.ContentType = "application/json; charset=utf-8";
            context.Response.Headers["Cache-Control"] = "no-store, no-cache, max-age=0";

            var payload = new
            {
                status = report.Status.ToString(),
                timestampUtc = DateTimeOffset.UtcNow,
                checks = report.Entries.ToDictionary(
                    entry => entry.Key,
                    entry => entry.Value.Status.ToString())
            };

            return context.Response.WriteAsync(
                JsonSerializer.Serialize(payload, SerializerOptions));
        }
    }
}
