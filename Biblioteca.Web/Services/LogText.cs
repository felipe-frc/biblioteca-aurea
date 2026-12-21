namespace Biblioteca.Web.Services;

/// <summary>Escapes line and terminal controls at log boundaries without changing domain values.</summary>
public static class LogText
{
    public static string SingleLine(string? value) => (value ?? string.Empty)
        .Replace("\r", "\\r")
        .Replace("\n", "\\n")
        .Replace("\u0085", "\\u0085")
        .Replace("\u2028", "\\u2028")
        .Replace("\u2029", "\\u2029")
        .Replace("\u001b", "\\u001b");
}
