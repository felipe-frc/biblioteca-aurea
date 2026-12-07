using System.Net;
using System.Net.Http.Json;
using Biblioteca.Domain.Enums;
using Biblioteca.Web.Dtos.Analytics;
using Biblioteca.Web.Dtos.Auth;
using Biblioteca.Web.Dtos.Catalogo;
using Biblioteca.Web.Dtos.Circulacao;
using Biblioteca.Web.Dtos.Common;
using Biblioteca.Web.Dtos.Livros;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.Sqlite;
using Xunit;

namespace Biblioteca.Tests.Integration;

[Collection("WebApplicationFactory")]
public class ApiV4EndToEndIntegrationTests
{
    private const string AdminUser = "admin_v4";
    private const string AdminPass = "AdminV4@2026!Strong";
    private const string LeitorPass = "LeitorV4@2026!Strong";
    private const string LeitorNewPass = "LeitorV4@2026!Nova9";

    [Fact]
    public async Task FluxoCompletoApiV4_AdminELeitorComIsolamentoDashboardRelatoriosEAuditoria()
    {
        var dbPath = Path.Combine(Path.GetTempPath(), $"biblioteca-api-v4-{Guid.NewGuid():N}.db");

        try
        {
            await using var factory = new WebApplicationFactory<Program>()
                .WithWebHostBuilder(builder =>
                {
                    builder.UseEnvironment("Development");
                    builder.UseSetting("ConnectionStrings:DefaultConnection", $"Data Source={dbPath}");
                    builder.UseSetting("BootstrapAdmin:Username", AdminUser);
                    builder.UseSetting("BootstrapAdmin:Password", AdminPass);
                    builder.UseSetting("BootstrapAdmin:ResetExistingPassword", "false");
                });

            using var adminClient = factory.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false, HandleCookies = true });
            using var leitor1Client = factory.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false, HandleCookies = true });
            using var leitor2Client = factory.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false, HandleCookies = true });

            // 1. Antiforgery token + sessão anônima
            await AtualizarCsrfAsync(adminClient);

            var anonSession = await adminClient.GetFromJsonAsync<SessionResponseDto>("/api/v1/auth/session");
            Assert.False(anonSession!.Autenticado);

            // 2. Login Admin via /api/v1/auth/login + renova token CSRF para sessão autenticada
            var loginAdminResp = await adminClient.PostAsJsonAsync("/api/v1/auth/login", new LoginRequestDto
            {
                Identificador = AdminUser,
                Senha = AdminPass
            });
            Assert.Equal(HttpStatusCode.OK, loginAdminResp.StatusCode);
            var adminSession = await loginAdminResp.Content.ReadFromJsonAsync<SessionResponseDto>();
            Assert.True(adminSession!.Autenticado);
            Assert.Equal("Administrador", adminSession.Papel);
            await AtualizarCsrfAsync(adminClient);

            // 3. Categoria CRUD
            var catCreateResp = await adminClient.PostAsJsonAsync("/api/v1/categorias", new CategoriaRequestDto
            {
                Nome = "Engenharia de Software",
                Descricao = "Arquitetura e boas práticas"
            });
            Assert.Equal(HttpStatusCode.Created, catCreateResp.StatusCode);
            var categoria = await catCreateResp.Content.ReadFromJsonAsync<CategoriaResponseDto>();
            Assert.NotNull(categoria);

            var categoriasPublicas = await leitor1Client.GetFromJsonAsync<List<CategoriaResponseDto>>("/api/v1/categorias");
            Assert.Single(categoriasPublicas!);

            // 4. Criar livro com ISBN-13, sinopse, capa HTTPS e categoria
            var livroResp = await adminClient.PostAsJsonAsync("/api/v1/livros", new LivroRequestDto
            {
                Titulo = "Clean Code",
                Subtitulo = "A Handbook of Agile Software Craftsmanship",
                Autor = "Robert C. Martin",
                Editora = "Prentice Hall",
                Edicao = "1ª edição",
                Isbn10 = "0-13-235088-2",
                Isbn13 = "978-0-13-235088-4",
                Sinopse = "Guia clássico sobre código limpo.",
                Idioma = "Inglês",
                CapaUrl = "https://cdn.biblioteca.example.com/clean-code.jpg",
                DataPublicacao = new DateTime(2008, 8, 1),
                NumeroPaginas = 464,
                CategoriaIds = new[] { categoria!.Id }
            });
            Assert.Equal(HttpStatusCode.Created, livroResp.StatusCode);
            var livro = await livroResp.Content.ReadFromJsonAsync<LivroResponseDto>();
            Assert.Equal("9780132350884", livro!.Isbn13);

            // 5. Consulta paginada por ISBN e categoria
            var pagedLivros = await leitor1Client.GetFromJsonAsync<PagedResultDto<LivroResponseDto>>(
                $"/api/v1/livros/paginado?busca=9780132350884&categoriaId={categoria.Id}&disponivel=true&ordenarPor=titulo&page=1&pageSize=10");
            Assert.Equal(1, pagedLivros!.TotalItems);
            Assert.Equal(1, pagedLivros.Items[0].TotalExemplares);

            // 6. Cadastrar segundo exemplar + alterar status de manutenção
            var ex2Resp = await adminClient.PostAsJsonAsync("/api/v1/exemplares", new ExemplarCreateRequestDto
            {
                LivroId = livro.Id,
                CodigoPatrimonial = "EX-EXTRA-02",
                Localizacao = "Estante B2",
                EstadoConservacao = "Novo"
            });
            Assert.Equal(HttpStatusCode.Created, ex2Resp.StatusCode);
            var ex2 = await ex2Resp.Content.ReadFromJsonAsync<ExemplarResponseDto>();

            var patchStatus = await adminClient.PatchAsJsonAsync($"/api/v1/exemplares/{ex2!.Id}/status", new ExemplarStatusRequestDto
            {
                NovoStatus = StatusExemplar.EmManutencao
            });
            Assert.Equal(HttpStatusCode.OK, patchStatus.StatusCode);

            var patchBack = await adminClient.PatchAsJsonAsync($"/api/v1/exemplares/{ex2.Id}/status", new ExemplarStatusRequestDto
            {
                NovoStatus = StatusExemplar.Disponivel
            });
            Assert.Equal(HttpStatusCode.OK, patchBack.StatusCode);

            // 7. Criar 2 usuários e provisionar acesso de leitor
            var u1Resp = await adminClient.PostAsJsonAsync("/api/v1/usuarios", new UsuarioRequestDto { Nome = "Leitor Um", Email = "leitor1@v4.test" });
            var u2Resp = await adminClient.PostAsJsonAsync("/api/v1/usuarios", new UsuarioRequestDto { Nome = "Leitor Dois", Email = "leitor2@v4.test" });
            Assert.Equal(HttpStatusCode.Created, u1Resp.StatusCode);
            Assert.Equal(HttpStatusCode.Created, u2Resp.StatusCode);
            var u1 = await u1Resp.Content.ReadFromJsonAsync<UsuarioResponseDto>();
            var u2 = await u2Resp.Content.ReadFromJsonAsync<UsuarioResponseDto>();

            Assert.Equal(HttpStatusCode.NoContent, (await adminClient.PostAsJsonAsync($"/api/v1/usuarios/{u1!.Id}/acesso", new LeitorAcessoRequestDto { Senha = LeitorPass })).StatusCode);
            Assert.Equal(HttpStatusCode.NoContent, (await adminClient.PostAsJsonAsync($"/api/v1/usuarios/{u2!.Id}/acesso", new LeitorAcessoRequestDto { Senha = LeitorPass })).StatusCode);

            // 8. Empréstimo para u1 e empréstimo para u2 (2 exemplares disponíveis!)
            var emp1Resp = await adminClient.PostAsJsonAsync("/api/v1/emprestimos", new EmprestimoCreateRequestDto { LivroId = livro.Id, UsuarioId = u1.Id });
            var emp2Resp = await adminClient.PostAsJsonAsync("/api/v1/emprestimos", new EmprestimoCreateRequestDto { LivroId = livro.Id, UsuarioId = u2.Id });
            Assert.Equal(HttpStatusCode.Created, emp1Resp.StatusCode);
            Assert.Equal(HttpStatusCode.Created, emp2Resp.StatusCode);
            var emp1 = await emp1Resp.Content.ReadFromJsonAsync<EmprestimoResponseDto>();
            var emp2 = await emp2Resp.Content.ReadFromJsonAsync<EmprestimoResponseDto>();

            // 9. Login do Leitor 1 e validação de isolamento (IDOR/BOLA)
            await AtualizarCsrfAsync(leitor1Client);
            var loginL1 = await leitor1Client.PostAsJsonAsync("/api/v1/auth/login", new LoginRequestDto { Identificador = "leitor1@v4.test", Senha = LeitorPass });
            Assert.Equal(HttpStatusCode.OK, loginL1.StatusCode);
            await AtualizarCsrfAsync(leitor1Client);

            var perfilL1 = await leitor1Client.GetFromJsonAsync<LeitorPerfilResponseDto>("/api/v1/me/perfil");
            Assert.Equal(u1.Id, perfilL1!.UsuarioId);
            Assert.Equal(1, perfilL1.EmprestimosAtivos);

            var meusEmprestimos = await leitor1Client.GetFromJsonAsync<PagedResultDto<EmprestimoResponseDto>>("/api/v1/me/emprestimos");
            Assert.Equal(1, meusEmprestimos!.TotalItems);
            Assert.Equal(emp1!.Id, meusEmprestimos.Items[0].Id);

            // Leitor 1 NÃO pode acessar rotas administrativas (403 Forbidden)
            Assert.Equal(HttpStatusCode.Forbidden, (await leitor1Client.GetAsync("/api/v1/dashboard")).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await leitor1Client.GetAsync("/api/v1/auditoria")).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await leitor1Client.GetAsync("/api/v1/usuarios")).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await leitor1Client.GetAsync("/api/v1/relatorios/disponibilidade")).StatusCode);

            // Leitor 1 NÃO pode renovar empréstimo do Leitor 2 (403 Forbidden)
            Assert.Equal(HttpStatusCode.Forbidden, (await leitor1Client.PostAsync($"/api/v1/me/emprestimos/{emp2!.Id}/renovacao", null)).StatusCode);

            // Leitor 1 PODE renovar seu próprio empréstimo (200 OK)
            var renL1 = await leitor1Client.PostAsync($"/api/v1/me/emprestimos/{emp1.Id}/renovacao", null);
            Assert.Equal(HttpStatusCode.OK, renL1.StatusCode);

            // Leitor 1 altera própria senha, faz logout e loga com a nova senha
            var chgPass = await leitor1Client.PostAsJsonAsync("/api/v1/auth/change-password", new ChangePasswordRequestDto
            {
                SenhaAtual = LeitorPass,
                NovaSenha = LeitorNewPass
            });
            Assert.Equal(HttpStatusCode.NoContent, chgPass.StatusCode);
            Assert.Equal(HttpStatusCode.NoContent, (await leitor1Client.PostAsync("/api/v1/auth/logout", null)).StatusCode);
            await AtualizarCsrfAsync(leitor1Client);
            Assert.Equal(HttpStatusCode.OK, (await leitor1Client.PostAsJsonAsync("/api/v1/auth/login", new LoginRequestDto { Identificador = "leitor1@v4.test", Senha = LeitorNewPass })).StatusCode);

            // 10. Dashboard, Relatórios e Auditoria (Admin)
            var dashboard = await adminClient.GetFromJsonAsync<DashboardApiResponseDto>("/api/v1/dashboard");
            Assert.Equal(1, dashboard!.TotalObras);
            Assert.Equal(2, dashboard.TotalExemplares);
            Assert.Equal(2, dashboard.ExemplaresEmprestados);
            Assert.Equal(2, dashboard.LeitoresComAcessoAtivo);

            var disp = await adminClient.GetFromJsonAsync<DisponibilidadeAcervoDto>("/api/v1/relatorios/disponibilidade");
            Assert.Equal(2, disp!.Emprestados);

            var obrasTop = await adminClient.GetFromJsonAsync<List<ObraMaisEmprestadaDto>>("/api/v1/relatorios/obras-mais-emprestadas");
            Assert.Single(obrasTop!);
            Assert.Equal(2, obrasTop![0].TotalEmprestimos);

            var porCat = await adminClient.GetFromJsonAsync<List<AcervoPorCategoriaDto>>("/api/v1/relatorios/acervo-categorias");
            Assert.Single(porCat!);

            var relEmp = await adminClient.GetFromJsonAsync<RelatorioPeriodoDto>("/api/v1/relatorios/emprestimos");
            Assert.Equal(2, relEmp!.Total);

            var relRes = await adminClient.GetFromJsonAsync<RelatorioReservasDto>("/api/v1/relatorios/reservas");
            Assert.Equal(0, relRes!.Total);

            var relUtil = await adminClient.GetFromJsonAsync<IndicadoresUtilizacaoDto>("/api/v1/relatorios/utilizacao");
            Assert.Equal(100.0, relUtil!.TaxaOcupacaoExemplaresPercentual);

            Assert.Equal(HttpStatusCode.OK, (await adminClient.GetAsync("/api/v1/relatorios/devolucoes")).StatusCode);
            Assert.Equal(HttpStatusCode.OK, (await adminClient.GetAsync("/api/v1/relatorios/atrasos")).StatusCode);

            // Auditoria registra operações sem vazar senhas
            var auditPage = await adminClient.GetFromJsonAsync<PagedResultDto<AuditLogResponseDto>>("/api/v1/auditoria?page=1&pageSize=50");
            Assert.True(auditPage!.TotalItems >= 5);
            var rawAuditJson = await adminClient.GetStringAsync("/api/v1/auditoria?page=1&pageSize=50");
            Assert.DoesNotContain(AdminPass, rawAuditJson);
            Assert.DoesNotContain(LeitorPass, rawAuditJson);
            Assert.DoesNotContain(LeitorNewPass, rawAuditJson);

            // 11. Devolução + verificação Swagger contém novos módulos
            Assert.Equal(HttpStatusCode.NoContent, (await adminClient.PostAsync($"/api/v1/emprestimos/{emp1.Id}/devolucao", null)).StatusCode);

            var swaggerJson = await adminClient.GetStringAsync("/swagger/v1/swagger.json");
            Assert.Contains("/api/v1/auth/login", swaggerJson);
            Assert.Contains("/api/v1/exemplares", swaggerJson);
            Assert.Contains("/api/v1/categorias", swaggerJson);
            Assert.Contains("/api/v1/reservas", swaggerJson);
            Assert.Contains("/api/v1/me/perfil", swaggerJson);
            Assert.Contains("/api/v1/dashboard", swaggerJson);
            Assert.Contains("/api/v1/relatorios/utilizacao", swaggerJson);
            Assert.Contains("/api/v1/auditoria", swaggerJson);
        }
        finally
        {
            SqliteConnection.ClearAllPools();
            if (File.Exists(dbPath))
                File.Delete(dbPath);
        }
    }

    private static async Task AtualizarCsrfAsync(HttpClient client)
    {
        var csrf = await client.GetFromJsonAsync<AntiforgeryTokenResponseDto>("/api/v1/auth/antiforgery-token");
        Assert.NotNull(csrf);
        Assert.False(string.IsNullOrWhiteSpace(csrf!.RequestToken));
        client.DefaultRequestHeaders.Remove(csrf.HeaderName);
        client.DefaultRequestHeaders.Add(csrf.HeaderName, csrf.RequestToken);
    }
}
