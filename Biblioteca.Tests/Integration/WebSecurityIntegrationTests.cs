using System.Net;
using System.IO.Compression;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.RegularExpressions;
using Biblioteca.Web.Dtos.Livros;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;
using Xunit;

namespace Biblioteca.Tests.Integration;

[Collection("WebApplicationFactory")]
public class WebSecurityIntegrationTests
{
    private const string TestAdminUser = "admin_test";
    private const string TestAdminPass = "Biblioteca@2026!Sec";

    [Theory]
    [InlineData("/", "/")]
    [InlineData("/Catalogo", "/Catalogo")]
    public async Task PublicMetadata_UsesConfiguredOriginInsteadOfRequestHost(string path, string canonicalPath)
    {
        var dbPath = CriarCaminhoBancoTemporario();
        try
        {
            await using var factory = CriarFactory(dbPath);
            using var client = factory.CreateClient(new WebApplicationFactoryClientOptions { BaseAddress = new Uri("https://untrusted.example") });
            using var response = await client.GetAsync(path);
            var html = await response.Content.ReadAsStringAsync();
            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
            Assert.Contains($"rel=\"canonical\" href=\"https://public.example{canonicalPath}\"", html);
            Assert.Contains("property=\"og:url\"", html);
            Assert.Contains("físic", WebUtility.HtmlDecode(html).ToLowerInvariant());
            Assert.DoesNotContain("name=\"robots\" content=\"noindex", html);
            Assert.False(response.Headers.Contains("X-Robots-Tag"));
        }
        finally { LimparBancoTemporario(dbPath); }
    }

    [Theory]
    [InlineData("/admin/login")]
    [InlineData("/Dashboard")]
    [InlineData("/api/v1/livros")]
    [InlineData("/Catalogo?busca=private-search")]
    public async Task PrivateAndFilteredResponses_RejectIndexing(string path)
    {
        var dbPath = CriarCaminhoBancoTemporario();
        try
        {
            await using var factory = CriarFactory(dbPath);
            using var client = factory.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
            using var response = await client.GetAsync(path);
            Assert.Contains("noindex", response.Headers.GetValues("X-Robots-Tag").Single());
            if (path == "/Dashboard")
                Assert.Equal(HttpStatusCode.Redirect, response.StatusCode);
        }
        finally { LimparBancoTemporario(dbPath); }
    }

    [Fact]
    public async Task Discovery_ListsOnlyCanonicalPublicPages()
    {
        var dbPath = CriarCaminhoBancoTemporario();
        try
        {
            await using var factory = CriarFactory(dbPath);
            using var client = factory.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
            var robots = await client.GetStringAsync("/robots.txt");
            Assert.Contains("Sitemap: https://public.example/sitemap.xml", robots);
            var document = System.Xml.Linq.XDocument.Parse(await client.GetStringAsync("/sitemap.xml"));
            System.Xml.Linq.XNamespace ns = "http://www.sitemaps.org/schemas/sitemap/0.9";
            Assert.Equal(new[] { "https://public.example/", "https://public.example/Catalogo" },
                document.Descendants(ns + "loc").Select(e => e.Value));
            await AutenticarAdminAsync(client);
            using var authenticated = await client.GetAsync("/Catalogo");
            Assert.Contains("noindex", authenticated.Headers.GetValues("X-Robots-Tag").Single());
        }
        finally { LimparBancoTemporario(dbPath); }
    }

    [Theory]
    [InlineData("br", "br")]
    [InlineData("gzip", "gzip")]
    [InlineData("identity", "")]
    [InlineData("br;q=0,gzip;q=0", "")]
    public async Task StaticAssets_NegotiateCompressionAndPreserveContent(string accepted, string expected)
    {
        var dbPath = CriarCaminhoBancoTemporario();
        try
        {
            await using var factory = CriarFactory(dbPath);
            using var client = factory.CreateClient(new WebApplicationFactoryClientOptions { BaseAddress = new Uri("https://localhost") });
            const string path = "/css/site.css?v=delivery-regression";
            var original = await client.GetByteArrayAsync(path);
            using var request = new HttpRequestMessage(HttpMethod.Get, path);
            request.Headers.TryAddWithoutValidation("Accept-Encoding", accepted);
            using var response = await client.SendAsync(request);
            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
            Assert.Contains("immutable", response.Headers.GetValues("Cache-Control").Single());

            var bytes = await response.Content.ReadAsByteArrayAsync();
            if (expected.Length == 0)
            {
                Assert.Empty(response.Content.Headers.ContentEncoding);
                Assert.Equal(original, bytes);
            }
            else
            {
                Assert.Equal(expected, Assert.Single(response.Content.Headers.ContentEncoding));
                Assert.Contains("Accept-Encoding", response.Headers.Vary);
                Assert.True(bytes.Length < original.Length);
                using var input = new MemoryStream(bytes);
                using Stream decoded = expected == "br"
                    ? new BrotliStream(input, CompressionMode.Decompress)
                    : new GZipStream(input, CompressionMode.Decompress);
                using var output = new MemoryStream();
                await decoded.CopyToAsync(output);
                Assert.Equal(original, output.ToArray());
            }
        }
        finally { LimparBancoTemporario(dbPath); }
    }

    [Fact]
    public async Task DynamicResponses_KeepAuthenticationTokensOutsideCompression()
    {
        var dbPath = CriarCaminhoBancoTemporario();
        try
        {
            await using var factory = CriarFactory(dbPath);
            using var client = factory.CreateClient(new WebApplicationFactoryClientOptions { BaseAddress = new Uri("https://localhost") });
            client.DefaultRequestHeaders.TryAddWithoutValidation("Accept-Encoding", "br,gzip");
            foreach (var path in new[] { "/", "/admin/login", "/api/v1/auth/antiforgery-token" })
            {
                using var response = await client.GetAsync(path);
                Assert.Equal(HttpStatusCode.OK, response.StatusCode);
                Assert.Empty(response.Content.Headers.ContentEncoding);
            }
        }
        finally { LimparBancoTemporario(dbPath); }
    }

    [Fact]
    public async Task RotasPublicasESwagger_DevemResponderComHeadersDeSegurancaECorrelationId()
    {
        var dbPath = CriarCaminhoBancoTemporario();
        try
        {
            await using var factory = CriarFactory(dbPath);
            using var client = factory.CreateClient(new WebApplicationFactoryClientOptions
            {
                AllowAutoRedirect = false
            });

            var home = await client.GetAsync("/");
            var catalogo = await client.GetAsync("/Catalogo");
            var apiGet = await client.GetAsync("/api/v1/livros");
            var swaggerJson = await client.GetAsync("/swagger/v1/swagger.json");

            Assert.Equal(HttpStatusCode.OK, home.StatusCode);
            Assert.Equal(HttpStatusCode.OK, catalogo.StatusCode);
            Assert.Equal(HttpStatusCode.OK, apiGet.StatusCode);
            Assert.Equal(HttpStatusCode.OK, swaggerJson.StatusCode);

            Assert.Equal("nosniff", home.Headers.GetValues("X-Content-Type-Options").Single());
            Assert.Equal("DENY", home.Headers.GetValues("X-Frame-Options").Single());
            Assert.True(home.Headers.Contains("X-Correlation-ID"));

            var swaggerContent = await swaggerJson.Content.ReadAsStringAsync();
            Assert.Contains("/api/v1/livros", swaggerContent);
            Assert.DoesNotContain("/admin/login", swaggerContent);
        }
        finally
        {
            LimparBancoTemporario(dbPath);
        }
    }

    [Fact]
    public async Task RotasProtegidasSemAutenticacao_DevemRetornar401NaApiERedirecionarNoMvc()
    {
        var dbPath = CriarCaminhoBancoTemporario();
        try
        {
            await using var factory = CriarFactory(dbPath);
            using var client = factory.CreateClient(new WebApplicationFactoryClientOptions
            {
                AllowAutoRedirect = false
            });

            var dashboard = await client.GetAsync("/Dashboard");
            Assert.Equal(HttpStatusCode.Redirect, dashboard.StatusCode);
            Assert.Contains("/admin/login", dashboard.Headers.Location?.ToString());

            var apiPost = await client.PostAsJsonAsync("/api/v1/livros", CriarLivroDto());
            Assert.Equal(HttpStatusCode.Unauthorized, apiPost.StatusCode);
            Assert.StartsWith("application/problem+json", apiPost.Content.Headers.ContentType?.ToString());
        }
        finally
        {
            LimparBancoTemporario(dbPath);
        }
    }

    [Fact]
    public async Task LoginAdminSemTokenCsrf_DeveRetornar400()
    {
        var dbPath = CriarCaminhoBancoTemporario();
        try
        {
            await using var factory = CriarFactory(dbPath);
            using var client = factory.CreateClient(new WebApplicationFactoryClientOptions
            {
                AllowAutoRedirect = false
            });

            var form = new FormUrlEncodedContent(new Dictionary<string, string>
            {
                ["Usuario"] = TestAdminUser,
                ["Senha"] = TestAdminPass
            });

            var response = await client.PostAsync("/admin/login", form);
            Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        }
        finally
        {
            LimparBancoTemporario(dbPath);
        }
    }

    [Fact]
    public async Task FluxoAutenticado_DeveAplicarNoStoreBloquearCsrfCrossSiteEPermitirCrudApi()
    {
        var dbPath = CriarCaminhoBancoTemporario();
        try
        {
            await using var factory = CriarFactory(dbPath);
            using var client = factory.CreateClient(new WebApplicationFactoryClientOptions
            {
                AllowAutoRedirect = false,
                HandleCookies = true
            });

            await AutenticarAdminAsync(client);

            // Dashboard autenticado deve retornar 200 com Cache-Control: no-store
            var dashboard = await client.GetAsync("/Dashboard");
            Assert.Equal(HttpStatusCode.OK, dashboard.StatusCode);
            Assert.Contains("no-store", dashboard.Headers.CacheControl?.ToString() ?? string.Empty);

            // POST cross-site autenticado por cookie deve ser bloqueado com 403
            using var crossSiteRequest = new HttpRequestMessage(HttpMethod.Post, "/api/v1/livros")
            {
                Content = JsonContent.Create(CriarLivroDto())
            };
            crossSiteRequest.Headers.Add("Origin", "https://atacante.example.com");
            crossSiteRequest.Headers.Add("Sec-Fetch-Site", "cross-site");

            var crossSiteResponse = await client.SendAsync(crossSiteRequest);
            Assert.Equal(HttpStatusCode.Forbidden, crossSiteResponse.StatusCode);

            // Obtém token CSRF válido para o usuário autenticado
            var csrf = await client.GetFromJsonAsync<Biblioteca.Web.Dtos.Auth.AntiforgeryTokenResponseDto>("/api/v1/auth/antiforgery-token");
            Assert.NotNull(csrf);

            // POST same-origin autenticado SEM token CSRF deve ser bloqueado com 400
            using var missingCsrfRequest = new HttpRequestMessage(HttpMethod.Post, "/api/v1/livros")
            {
                Content = JsonContent.Create(CriarLivroDto())
            };
            missingCsrfRequest.Headers.Add("Origin", client.BaseAddress!.GetLeftPart(UriPartial.Authority));
            missingCsrfRequest.Headers.Add("Sec-Fetch-Site", "same-origin");
            Assert.Equal(HttpStatusCode.BadRequest, (await client.SendAsync(missingCsrfRequest)).StatusCode);

            // POST same-origin autenticado COM token CSRF deve criar livro (201)
            using var sameOriginRequest = new HttpRequestMessage(HttpMethod.Post, "/api/v1/livros")
            {
                Content = JsonContent.Create(CriarLivroDto())
            };
            sameOriginRequest.Headers.Add("Origin", client.BaseAddress!.GetLeftPart(UriPartial.Authority));
            sameOriginRequest.Headers.Add("Sec-Fetch-Site", "same-origin");
            sameOriginRequest.Headers.Add(csrf!.HeaderName, csrf.RequestToken);

            var createResponse = await client.SendAsync(sameOriginRequest);
            Assert.Equal(HttpStatusCode.Created, createResponse.StatusCode);

            var created = await createResponse.Content.ReadFromJsonAsync<LivroResponseDto>();
            Assert.NotNull(created);
            Assert.True(created!.Id > 0);

            // DELETE autenticado com token CSRF deve remover livro (204)
            using var deleteRequest = new HttpRequestMessage(HttpMethod.Delete, $"/api/v1/livros/{created.Id}");
            deleteRequest.Headers.Add(csrf.HeaderName, csrf.RequestToken);
            var deleteResponse = await client.SendAsync(deleteRequest);
            Assert.Equal(HttpStatusCode.NoContent, deleteResponse.StatusCode);
        }
        finally
        {
            LimparBancoTemporario(dbPath);
        }
    }

    [Fact]
    public async Task LoginAdmin_AposTresTentativasInvalidas_DeveBloquearCom429()
    {
        var dbPath = CriarCaminhoBancoTemporario();
        try
        {
            await using var factory = CriarFactory(dbPath);
            using var client = factory.CreateClient(new WebApplicationFactoryClientOptions
            {
                AllowAutoRedirect = false,
                HandleCookies = true
            });

            var token = await ObterAntiForgeryTokenAsync(client, "/admin/login");

            for (var i = 0; i < 3; i++)
            {
                var attempt = await client.PostAsync("/admin/login", new FormUrlEncodedContent(new Dictionary<string, string>
                {
                    ["__RequestVerificationToken"] = token,
                    ["Usuario"] = TestAdminUser,
                    ["Senha"] = "SenhaErrada@1234"
                }));
                Assert.Equal(HttpStatusCode.OK, attempt.StatusCode);
            }

            var blocked = await client.PostAsync("/admin/login", new FormUrlEncodedContent(new Dictionary<string, string>
            {
                ["__RequestVerificationToken"] = token,
                ["Usuario"] = TestAdminUser,
                ["Senha"] = TestAdminPass
            }));

            Assert.Equal(HttpStatusCode.TooManyRequests, blocked.StatusCode);
        }
        finally
        {
            LimparBancoTemporario(dbPath);
        }
    }

    private static async Task AutenticarAdminAsync(HttpClient client)
    {
        var token = await ObterAntiForgeryTokenAsync(client, "/admin/login");

        var loginResponse = await client.PostAsync("/admin/login", new FormUrlEncodedContent(new Dictionary<string, string>
        {
            ["__RequestVerificationToken"] = token,
            ["Usuario"] = TestAdminUser,
            ["Senha"] = TestAdminPass
        }));

        Assert.Equal(HttpStatusCode.Redirect, loginResponse.StatusCode);
    }

    private static async Task<string> ObterAntiForgeryTokenAsync(HttpClient client, string path)
    {
        var html = await client.GetStringAsync(path);
        var match = Regex.Match(
            html,
            "name=\"__RequestVerificationToken\"[^>]*value=\"([^\"]+)\"",
            RegexOptions.IgnoreCase);

        Assert.True(match.Success, "Token antiforgery nao encontrado no formulario.");
        return match.Groups[1].Value;
    }

    private static LivroRequestDto CriarLivroDto() => new()
    {
        Titulo = "Clean Code",
        Autor = "Robert C. Martin",
        Editora = "Alta Books",
        Edicao = "1ª edição",
        DataPublicacao = new DateTime(2008, 8, 1),
        NumeroPaginas = 425
    };

    private static WebApplicationFactory<Program> CriarFactory(string dbPath)
    {
        return new WebApplicationFactory<Program>()
            .WithWebHostBuilder(builder =>
            {
                builder.UseEnvironment("Development");
                builder.UseSetting("PublicSiteUrl", "https://public.example/");
                builder.UseSetting("ConnectionStrings:DefaultConnection", $"Data Source={dbPath}");
                builder.UseSetting("BootstrapAdmin:Username", TestAdminUser);
                builder.UseSetting("BootstrapAdmin:Password", TestAdminPass);
                builder.UseSetting("BootstrapAdmin:ResetExistingPassword", "false");
            });
    }

    private static string CriarCaminhoBancoTemporario() =>
        Path.Combine(Path.GetTempPath(), $"biblioteca-websec-{Guid.NewGuid():N}.db");

    private static void LimparBancoTemporario(string dbPath)
    {
        Microsoft.Data.Sqlite.SqliteConnection.ClearAllPools();
        if (File.Exists(dbPath))
            File.Delete(dbPath);
    }
}
