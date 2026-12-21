namespace Biblioteca.Web.Configuration;

/// <summary>Trusted public origin, independent of the incoming Host header.</summary>
public sealed class PublicSiteUrls
{
    public PublicSiteUrls(string? value)
    {
        if (!Uri.TryCreate(value, UriKind.Absolute, out var origin) ||
            origin.Scheme != Uri.UriSchemeHttps || origin.UserInfo.Length != 0 ||
            origin.AbsolutePath != "/" || origin.Query.Length != 0 || origin.Fragment.Length != 0)
            throw new InvalidOperationException("PublicSiteUrl must be an absolute HTTPS origin without a path, query or credentials.");

        Home = origin.AbsoluteUri;
        Catalog = new Uri(origin, "Catalogo").AbsoluteUri;
        Sitemap = new Uri(origin, "sitemap.xml").AbsoluteUri;
    }

    public string Home { get; }
    public string Catalog { get; }
    public string Sitemap { get; }
}
