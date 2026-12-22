using System.Xml.Linq;
using Biblioteca.Web.Configuration;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Biblioteca.Web.Controllers;

[AllowAnonymous]
public sealed class PublicDiscoveryController(PublicSiteUrls urls) : Controller
{
    [HttpGet("/robots.txt")]
    public ContentResult Robots() =>
        Content($"User-agent: *\nAllow: /\nSitemap: {urls.Sitemap}\n", "text/plain; charset=utf-8");

    [HttpGet("/sitemap.xml")]
    public ContentResult Sitemap()
    {
        XNamespace ns = "http://www.sitemaps.org/schemas/sitemap/0.9";
        var document = new XDocument(new XElement(ns + "urlset",
            new[] { urls.Home, urls.Catalog }.Select(url =>
                new XElement(ns + "url", new XElement(ns + "loc", url)))));
        return Content(document.ToString(), "application/xml; charset=utf-8");
    }
}
