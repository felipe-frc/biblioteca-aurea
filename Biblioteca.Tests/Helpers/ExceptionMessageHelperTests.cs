using Biblioteca.Web.Helpers;
using Xunit;

namespace Biblioteca.Tests.Helpers;

public class ExceptionMessageHelperTests
{
    [Fact]
    public void LimparMensagemDeExcecao_DeveRemoverTrechoDoParametro()
    {
        var mensagem = "O valor informado é inválido. (Parameter 'valor')";

        var resultado = ExceptionMessageHelper.LimparMensagemDeExcecao(mensagem);

        Assert.Equal("O valor informado é inválido.", resultado);
    }

    [Fact]
    public void LimparMensagemDeExcecao_DeveManterMensagem_QuandoNaoExisteParametro()
    {
        var mensagem = "O valor informado é inválido.";

        var resultado = ExceptionMessageHelper.LimparMensagemDeExcecao(mensagem);

        Assert.Equal(mensagem, resultado);
    }

    [Fact]
    public void LimparMensagemDeExcecao_DeveRetornarStringVazia_QuandoMensagemForVazia()
    {
        var resultado = ExceptionMessageHelper.LimparMensagemDeExcecao(string.Empty);

        Assert.Equal(string.Empty, resultado);
    }
}