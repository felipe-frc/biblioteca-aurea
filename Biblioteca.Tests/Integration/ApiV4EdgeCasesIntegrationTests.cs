using System.Net;
using System.Net.Http.Json;
using Biblioteca.Domain.Enums;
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
public class ApiV4EdgeCasesIntegrationTests
{
    private const string AdminUser = "admin_edge";
    private const string AdminPass = "AdminEdge@2026!Ok";
    private const string LeitorPass = "LeitorEdge@2026!Ok";

    [Fact]
    public async Task EndpointsApiV4_CenariosDeErroConflitoReservasEContaDesativada_DevemRetornarStatusCorretos()
    {
        var dbPath = Path.Combine(Path.GetTempPath(), $"biblioteca-api-edge-{Guid.NewGuid():N}.db");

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

            using var admin = factory.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false, HandleCookies = true });
            using var leitor = factory.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false, HandleCookies = true });

            // Login inválido retorna 401
            await AtualizarCsrfAsync(admin);
            Assert.Equal(HttpStatusCode.Unauthorized, (await admin.PostAsJsonAsync("/api/v1/auth/login", new LoginRequestDto { Identificador = AdminUser, Senha = "errada" })).StatusCode);

            // Login Admin válido
            Assert.Equal(HttpStatusCode.OK, (await admin.PostAsJsonAsync("/api/v1/auth/login", new LoginRequestDto { Identificador = AdminUser, Senha = AdminPass })).StatusCode);
            await AtualizarCsrfAsync(admin);

            // Alterar senha Admin (senha atual errada -> 400; senha fraca -> 400; válida -> 204)
            Assert.Equal(HttpStatusCode.BadRequest, (await admin.PostAsJsonAsync("/api/v1/auth/change-password", new ChangePasswordRequestDto { SenhaAtual = "Errada@123456", NovaSenha = "NovaSenha@2026!" })).StatusCode);
            Assert.Equal(HttpStatusCode.BadRequest, (await admin.PostAsJsonAsync("/api/v1/auth/change-password", new ChangePasswordRequestDto { SenhaAtual = AdminPass, NovaSenha = "fraca" })).StatusCode);
            Assert.Equal(HttpStatusCode.NoContent, (await admin.PostAsJsonAsync("/api/v1/auth/change-password", new ChangePasswordRequestDto { SenhaAtual = AdminPass, NovaSenha = "AdminEdge@2026!New" })).StatusCode);

            // Categorias: criar, duplicada (409), atualizar, 404, remover
            var c1 = await (await admin.PostAsJsonAsync("/api/v1/categorias", new CategoriaRequestDto { Nome = "Ficção", Descricao = "Obras literárias" })).Content.ReadFromJsonAsync<CategoriaResponseDto>();
            Assert.Equal(HttpStatusCode.Conflict, (await admin.PostAsJsonAsync("/api/v1/categorias", new CategoriaRequestDto { Nome = "ficção" })).StatusCode);
            Assert.Equal(HttpStatusCode.OK, (await admin.GetAsync($"/api/v1/categorias/{c1!.Id}")).StatusCode);
            Assert.Equal(HttpStatusCode.NotFound, (await admin.GetAsync("/api/v1/categorias/9999")).StatusCode);
            Assert.Equal(HttpStatusCode.OK, (await admin.PutAsJsonAsync($"/api/v1/categorias/{c1.Id}", new CategoriaRequestDto { Nome = "Ficção Científica", Descricao = "Sci-Fi" })).StatusCode);
            Assert.Equal(HttpStatusCode.NotFound, (await admin.PutAsJsonAsync("/api/v1/categorias/9999", new CategoriaRequestDto { Nome = "Outro" })).StatusCode);
            Assert.Equal(HttpStatusCode.NotFound, (await admin.DeleteAsync("/api/v1/categorias/9999")).StatusCode);

            var cTemp = await (await admin.PostAsJsonAsync("/api/v1/categorias", new CategoriaRequestDto { Nome = "Temporaria" })).Content.ReadFromJsonAsync<CategoriaResponseDto>();
            Assert.Equal(HttpStatusCode.NoContent, (await admin.DeleteAsync($"/api/v1/categorias/{cTemp!.Id}")).StatusCode);

            // Livro com ISBN duplicado (409) e atualização + ordenações da busca paginada
            var l1 = await (await admin.PostAsJsonAsync("/api/v1/livros", new LivroRequestDto
            {
                Titulo = "Duna",
                Autor = "Frank Herbert",
                Editora = "Aleph",
                Edicao = "1ª",
                Isbn13 = "978-0-441-17271-9",
                DataPublicacao = new DateTime(1965, 8, 1),
                NumeroPaginas = 680,
                CategoriaIds = new[] { c1.Id }
            })).Content.ReadFromJsonAsync<LivroResponseDto>();

            // Categoria vinculada não pode ser excluída (409)
            Assert.Equal(HttpStatusCode.Conflict, (await admin.DeleteAsync($"/api/v1/categorias/{c1.Id}")).StatusCode);

            // ISBN-13 duplicado -> 409
            Assert.Equal(HttpStatusCode.Conflict, (await admin.PostAsJsonAsync("/api/v1/livros", new LivroRequestDto
            {
                Titulo = "Outro Livro",
                Autor = "Outro Autor",
                Editora = "Ed",
                Edicao = "1ª",
                Isbn13 = "9780441172719",
                DataPublicacao = new DateTime(2000, 1, 1),
                NumeroPaginas = 100
            })).StatusCode);

            // Atualizar livro com metadados
            Assert.Equal(HttpStatusCode.OK, (await admin.PutAsJsonAsync($"/api/v1/livros/{l1!.Id}", new LivroRequestDto
            {
                Titulo = "Duna",
                Subtitulo = "Livro Um",
                Autor = "Frank Herbert",
                Editora = "Aleph",
                Edicao = "2ª",
                Isbn13 = "9780441172719",
                Idioma = "Português",
                DataPublicacao = new DateTime(1965, 8, 1),
                NumeroPaginas = 680,
                CategoriaIds = new[] { c1.Id }
            })).StatusCode);

            // Ordenações paginadas (autor, dataPublicacao, id, desc)
            Assert.Equal(HttpStatusCode.OK, (await admin.GetAsync("/api/v1/livros/paginado?ordenarPor=autor&direcao=desc")).StatusCode);
            Assert.Equal(HttpStatusCode.OK, (await admin.GetAsync("/api/v1/livros/paginado?ordenarPor=datapublicacao&direcao=asc")).StatusCode);
            Assert.Equal(HttpStatusCode.OK, (await admin.GetAsync("/api/v1/livros/paginado?ordenarPor=id&direcao=desc")).StatusCode);

            // Exemplares: GET paginado, GET by id, PUT, código duplicado (409), 404
            var exPage = await admin.GetFromJsonAsync<PagedResultDto<ExemplarResponseDto>>($"/api/v1/exemplares?livroId={l1.Id}&status=Disponivel&busca=EX-");
            Assert.Equal(1, exPage!.TotalItems);
            var ex1Id = exPage.Items[0].Id;

            Assert.Equal(HttpStatusCode.OK, (await admin.GetAsync($"/api/v1/exemplares/{ex1Id}")).StatusCode);
            Assert.Equal(HttpStatusCode.NotFound, (await admin.GetAsync("/api/v1/exemplares/9999")).StatusCode);
            Assert.Equal(HttpStatusCode.OK, (await admin.PutAsJsonAsync($"/api/v1/exemplares/{ex1Id}", new ExemplarUpdateRequestDto { Localizacao = "Corredor 1", EstadoConservacao = "Ótimo" })).StatusCode);
            Assert.Equal(HttpStatusCode.NotFound, (await admin.PutAsJsonAsync("/api/v1/exemplares/9999", new ExemplarUpdateRequestDto { Localizacao = "X" })).StatusCode);
            Assert.Equal(HttpStatusCode.Conflict, (await admin.PostAsJsonAsync("/api/v1/exemplares", new ExemplarCreateRequestDto { LivroId = l1.Id, CodigoPatrimonial = exPage.Items[0].CodigoPatrimonial })).StatusCode);

            // Usuários: CRUD, 404, 409 email duplicado, provisionamento e desativação de acesso
            var u1 = await (await admin.PostAsJsonAsync("/api/v1/usuarios", new UsuarioRequestDto { Nome = "Paul Atreides", Email = "paul@arrakis.test" })).Content.ReadFromJsonAsync<UsuarioResponseDto>();
            Assert.Equal(HttpStatusCode.Conflict, (await admin.PostAsJsonAsync("/api/v1/usuarios", new UsuarioRequestDto { Nome = "Outro", Email = "paul@arrakis.test" })).StatusCode);
            Assert.Equal(HttpStatusCode.OK, (await admin.GetAsync($"/api/v1/usuarios/{u1!.Id}")).StatusCode);
            Assert.Equal(HttpStatusCode.NotFound, (await admin.GetAsync("/api/v1/usuarios/9999")).StatusCode);
            Assert.Equal(HttpStatusCode.OK, (await admin.GetAsync("/api/v1/usuarios?busca=Paul")).StatusCode);
            Assert.Equal(HttpStatusCode.OK, (await admin.PutAsJsonAsync($"/api/v1/usuarios/{u1.Id}", new UsuarioRequestDto { Nome = "Paul Muad'Dib", Email = "paul@arrakis.test" })).StatusCode);
            Assert.Equal(HttpStatusCode.BadRequest, (await admin.PostAsJsonAsync($"/api/v1/usuarios/{u1.Id}/acesso", new LeitorAcessoRequestDto { Senha = "fraca" })).StatusCode);
            Assert.Equal(HttpStatusCode.NoContent, (await admin.PostAsJsonAsync($"/api/v1/usuarios/{u1.Id}/acesso", new LeitorAcessoRequestDto { Senha = LeitorPass })).StatusCode);

            // Desativar acesso bloqueia login do leitor
            await AtualizarCsrfAsync(leitor);
            Assert.Equal(HttpStatusCode.NoContent, (await admin.PatchAsJsonAsync($"/api/v1/usuarios/{u1.Id}/acesso", new LeitorAcessoStatusRequestDto { Ativo = false })).StatusCode);
            Assert.Equal(HttpStatusCode.Unauthorized, (await leitor.PostAsJsonAsync("/api/v1/auth/login", new LoginRequestDto { Identificador = "paul@arrakis.test", Senha = LeitorPass })).StatusCode);

            // Reativar acesso permite login
            Assert.Equal(HttpStatusCode.NoContent, (await admin.PatchAsJsonAsync($"/api/v1/usuarios/{u1.Id}/acesso", new LeitorAcessoStatusRequestDto { Ativo = true })).StatusCode);
            Assert.Equal(HttpStatusCode.OK, (await leitor.PostAsJsonAsync("/api/v1/auth/login", new LoginRequestDto { Identificador = "paul@arrakis.test", Senha = LeitorPass })).StatusCode);
            await AtualizarCsrfAsync(leitor);

            // Leitor cria reserva via /api/v1/reservas, consulta /api/v1/me/reservas e /api/v1/reservas
            var resResp = await leitor.PostAsJsonAsync("/api/v1/reservas", new ReservaCreateRequestDto { LivroId = l1.Id });
            Assert.Equal(HttpStatusCode.Created, resResp.StatusCode);
            var reserva = await resResp.Content.ReadFromJsonAsync<ReservaResponseDto>();
            Assert.Equal(StatusReserva.DisponivelParaRetirada, reserva!.Status);

            var minhasReservas = await leitor.GetFromJsonAsync<PagedResultDto<ReservaResponseDto>>("/api/v1/me/reservas");
            Assert.Equal(1, minhasReservas!.TotalItems);

            var reservasAdmin = await admin.GetFromJsonAsync<PagedResultDto<ReservaResponseDto>>($"/api/v1/reservas?livroId={l1.Id}&status=DisponivelParaRetirada");
            Assert.Equal(1, reservasAdmin!.TotalItems);

            // Admin atende reserva -> gera empréstimo
            var atenderResp = await admin.PostAsJsonAsync($"/api/v1/reservas/{reserva.Id}/atender", new ReservaAtenderRequestDto());
            Assert.Equal(HttpStatusCode.OK, atenderResp.StatusCode);
            var emp = await atenderResp.Content.ReadFromJsonAsync<EmprestimoResponseDto>();

            // Empréstimos GET paginado, GET by id, 404, renovação admin, devolução
            Assert.Equal(HttpStatusCode.OK, (await admin.GetAsync("/api/v1/emprestimos?filtroStatus=ativos&busca=Duna")).StatusCode);
            Assert.Equal(HttpStatusCode.OK, (await admin.GetAsync($"/api/v1/emprestimos/{emp!.Id}")).StatusCode);
            Assert.Equal(HttpStatusCode.NotFound, (await admin.GetAsync("/api/v1/emprestimos/9999")).StatusCode);
            Assert.Equal(HttpStatusCode.BadRequest, (await admin.PostAsJsonAsync("/api/v1/emprestimos", new EmprestimoCreateRequestDto { UsuarioId = u1.Id })).StatusCode);
            Assert.Equal(HttpStatusCode.OK, (await admin.PostAsync($"/api/v1/emprestimos/{emp.Id}/renovacao", null)).StatusCode);
            Assert.Equal(HttpStatusCode.NoContent, (await admin.PostAsync($"/api/v1/emprestimos/{emp.Id}/devolucao", null)).StatusCode);
            Assert.Equal(HttpStatusCode.Conflict, (await admin.PostAsync($"/api/v1/emprestimos/{emp.Id}/devolucao", null)).StatusCode);

            // Histórico do leitor contém empréstimo devolvido
            var historico = await leitor.GetFromJsonAsync<PagedResultDto<EmprestimoResponseDto>>("/api/v1/me/historico");
            Assert.Equal(1, historico!.TotalItems);

            // Nova reserva + cancelamento pelo próprio leitor em /api/v1/me/reservas/{id}/cancelar
            var res2 = await (await leitor.PostAsJsonAsync("/api/v1/reservas", new ReservaCreateRequestDto { LivroId = l1.Id })).Content.ReadFromJsonAsync<ReservaResponseDto>();
            Assert.Equal(HttpStatusCode.NoContent, (await leitor.PostAsync($"/api/v1/me/reservas/{res2!.Id}/cancelar", null)).StatusCode);
            Assert.Equal(HttpStatusCode.OK, (await admin.PostAsync("/api/v1/reservas/processar-expiracoes", null)).StatusCode);

            // Usuário com histórico não pode ser excluído (409); usuário sem histórico pode (204)
            Assert.Equal(HttpStatusCode.Conflict, (await admin.DeleteAsync($"/api/v1/usuarios/{u1.Id}")).StatusCode);
            var uTemp = await (await admin.PostAsJsonAsync("/api/v1/usuarios", new UsuarioRequestDto { Nome = "Temp", Email = "temp@arrakis.test" })).Content.ReadFromJsonAsync<UsuarioResponseDto>();
            Assert.Equal(HttpStatusCode.NoContent, (await admin.DeleteAsync($"/api/v1/usuarios/{uTemp!.Id}")).StatusCode);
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
        client.DefaultRequestHeaders.Remove(csrf!.HeaderName);
        client.DefaultRequestHeaders.Add(csrf.HeaderName, csrf.RequestToken);
    }
}
