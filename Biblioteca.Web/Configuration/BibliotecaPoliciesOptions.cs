namespace Biblioteca.Web.Configuration
{
    public sealed class BibliotecaPoliciesOptions
    {
        public const string SectionName = "BibliotecaPolicies";

        public int PrazoEmprestimoPadraoDias { get; set; } = 7;

        public int PrazoMaximoEmprestimoDias { get; set; } = 365;

        public int MaximoRenovacoes { get; set; } = 2;

        public int DiasExtensaoRenovacao { get; set; } = 7;

        public bool PermitirRenovacaoEmAtraso { get; set; } = false;

        public int PrazoRetiradaReservaHoras { get; set; } = 48;

        public int TamanhoPaginaPadrao { get; set; } = 10;

        public int MaximoTamanhoPagina { get; set; } = 50;
    }
}
