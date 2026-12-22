using Biblioteca.Web.Services;
using Xunit;

namespace Biblioteca.Tests.Services;

public class LogTextTests
{
    [Theory]
    [InlineData(null, "")]
    [InlineData("Título — Áurea", "Título — Áurea")]
    [InlineData("search\r\nFORGED", "search\\r\\nFORGED")]
    [InlineData("\n\n", "\\n\\n")]
    [InlineData("a\u0085b\u2028c\u2029d", "a\\u0085b\\u2028c\\u2029d")]
    [InlineData("\u001b[31m", "\\u001b[31m")]
    public void SingleLine_EscapesControlsAndPreservesReadableValues(string? input, string expected)
    {
        var logged = LogText.SingleLine(input);
        Assert.Equal(expected, logged);
        Assert.DoesNotContain('\r', logged);
        Assert.DoesNotContain('\n', logged);
    }
}
