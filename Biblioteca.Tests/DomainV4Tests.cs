using Biblioteca.Domain.Entities;
using Biblioteca.Domain.Enums;
using Biblioteca.Domain.Services;
using Xunit;

namespace Biblioteca.Tests;

public class DomainV4Tests
{
    [Theory]
    [InlineData("0-306-40615-2", true)]
    [InlineData("0306406152", true)]
    [InlineData("0-8044-2957-X", true)]
    [InlineData("0-306-40615-3", false)]
    [InlineData("12345", false)]
    public void IsbnValidator_Isbn10_DeveValidarDigitoVerificador(string isbn, bool esperado)
    {
        Assert.Equal(esperado, IsbnValidator.IsValidIsbn10(isbn));
    }

    [Theory]
    [InlineData("978-0-306-40615-7", true)]
    [InlineData("9780132350884", true)]
    [InlineData("979-10-323-0569-0", true)]
    [InlineData("978-0-306-40615-8", false)]
    [InlineData("977-0-306-40615-7", false)]
    public void IsbnValidator_Isbn13_DeveValidarDigitoVerificador(string isbn, bool esperado)
    {
        Assert.Equal(esperado, IsbnValidator.IsValidIsbn13(isbn));
    }

    [Fact]
    public void Livro_AtualizarMetadadosBibliograficos_ComValoresValidos_DeveNormalizarEPersistir()
    {
        var livro = new Livro("Clean Code", "Robert C. Martin", "Alta Books", "1ª", new DateTime(2008, 8, 1), 425);

        livro.AtualizarMetadadosBibliograficos(
            "Manual de Artesanato de Software",
            "0-13-235088-2",
            "978-0-13-235088-4",
            "Boas práticas de código limpo.",
            "Português",
            "https://cdn.biblioteca.example.com/capas/clean-code.jpg");

        Assert.Equal("Manual de Artesanato de Software", livro.Subtitulo);
        Assert.Equal("0132350882", livro.Isbn10);
        Assert.Equal("9780132350884", livro.Isbn13);
        Assert.Equal("Português", livro.Idioma);
        Assert.StartsWith("https://", livro.CapaUrl);
        Assert.Equal(livro.CapaUrl, livro.CapaUrlEfetiva);
    }

    [Fact]
    public void Livro_CapaUrlNaoHttps_DeveRejeitar()
    {
        var livro = new Livro("Clean Code", "Robert C. Martin", 2008);
        Assert.Equal(Livro.CapaPadraoUrl, livro.CapaUrlEfetiva);

        Assert.Throws<ArgumentException>(() =>
            livro.AtualizarMetadadosBibliograficos(null, null, null, null, null, "http://inseguro.example.com/capa.jpg"));
    }

    [Fact]
    public void Exemplar_TransicoesDeEstado_DevemRespeitarRegrasDeDominio()
    {
        var exemplar = new Exemplar(1, "ex-000001-01", "Estante A1", "Bom");

        Assert.Equal("EX-000001-01", exemplar.CodigoPatrimonial);
        Assert.Equal(StatusExemplar.Disponivel, exemplar.Status);

        exemplar.MarcarComoEmprestado();
        Assert.Equal(StatusExemplar.Emprestado, exemplar.Status);

        Assert.Throws<InvalidOperationException>(() => exemplar.EnviarParaManutencao());
        Assert.Throws<InvalidOperationException>(() => exemplar.Inativar());
        Assert.Throws<InvalidOperationException>(() => exemplar.AlterarStatusAdministrativo(StatusExemplar.Disponivel));

        exemplar.MarcarComoDisponivel();
        exemplar.AlterarStatusAdministrativo(StatusExemplar.EmManutencao);
        Assert.Equal(StatusExemplar.EmManutencao, exemplar.Status);

        exemplar.AlterarStatusAdministrativo(StatusExemplar.Inativo);
        Assert.Equal(StatusExemplar.Inativo, exemplar.Status);

        exemplar.AlterarStatusAdministrativo(StatusExemplar.Disponivel);
        Assert.Equal(StatusExemplar.Disponivel, exemplar.Status);
    }

    [Fact]
    public void Reserva_FluxoCompleto_DisponibilizarAtenderCancelarEExpirar()
    {
        var agora = new DateTime(2026, 12, 1, 12, 0, 0, DateTimeKind.Utc);
        var exemplar = new Exemplar(1, "EX-001");
        var reserva = new Reserva(1, 10, agora);

        reserva.DisponibilizarParaRetirada(exemplar, TimeSpan.FromHours(48), agora);

        Assert.Equal(StatusReserva.DisponivelParaRetirada, reserva.Status);
        Assert.Equal(StatusExemplar.Reservado, exemplar.Status);
        Assert.Equal(agora.AddHours(48), reserva.DataExpiracaoRetiradaUtc);
        Assert.False(reserva.EstaExpiradaParaRetirada(agora.AddHours(24)));
        Assert.True(reserva.EstaExpiradaParaRetirada(agora.AddHours(49)));

        reserva.MarcarComoAtendida(agora.AddHours(10));
        Assert.Equal(StatusReserva.Atendida, reserva.Status);
        Assert.False(reserva.EstaAtiva);

        var reserva2 = new Reserva(1, 11, agora);
        reserva2.Cancelar(agora.AddMinutes(5));
        Assert.Equal(StatusReserva.Cancelada, reserva2.Status);
    }

    [Fact]
    public void Emprestimo_PorExemplarERenovacao_DeveValidarLimiteEAtraso()
    {
        var livro = new Livro(1, "DDD", "Eric Evans", 2003);
        var exemplar = new Exemplar(livro, "EX-DDD-01");
        var usuario = new Usuario(1, "Leitor", "leitor@biblioteca.test");

        var emprestimo = new Emprestimo(exemplar, usuario, DateTime.Today.AddDays(7));
        Assert.Equal(StatusExemplar.Emprestado, exemplar.Status);
        Assert.Equal(0, emprestimo.QuantidadeRenovacoes);

        var ren1 = emprestimo.Renovar(7, maxRenovacoes: 1, realizadoPor: "leitor@biblioteca.test");
        Assert.Equal(1, emprestimo.QuantidadeRenovacoes);
        Assert.Equal(DateTime.Today.AddDays(14), emprestimo.DataPrevistaDevolucao);
        Assert.Equal(DateTime.Today.AddDays(14), ren1.NovaDataPrevista);

        Assert.Throws<InvalidOperationException>(() =>
            emprestimo.Renovar(7, maxRenovacoes: 1, realizadoPor: "leitor@biblioteca.test"));

        emprestimo.DevolverPorExemplar();
        Assert.Equal(StatusExemplar.Disponivel, exemplar.Status);
        Assert.Throws<InvalidOperationException>(() =>
            emprestimo.Renovar(7, maxRenovacoes: 3, realizadoPor: "admin"));
    }

    [Fact]
    public void Categoria_LeitorAccount_AuditLog_DevemValidarCamposObrigatorios()
    {
        var cat = new Categoria("  Engenharia de Software ", "Livros técnicos");
        Assert.Equal("Engenharia de Software", cat.Nome);
        Assert.Equal("ENGENHARIA DE SOFTWARE", cat.NomeNormalizado);

        var conta = new LeitorAccount(5, "Leitor@Test.com", "hash-valido");
        Assert.Equal("LEITOR@TEST.COM", conta.EmailNormalized);
        Assert.True(conta.IsActive);
        conta.Desativar();
        Assert.False(conta.IsActive);
        conta.Ativar();
        Assert.True(conta.IsActive);

        var audit = new AuditLog("Livro.Criar", "Livro", "1", "Success", "admin", "Administrador", "corr-1", "Criado");
        Assert.Equal("Livro.Criar", audit.OperationType);
        Assert.Equal("Success", audit.Outcome);
    }
}
