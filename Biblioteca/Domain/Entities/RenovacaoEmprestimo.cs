namespace Biblioteca.Domain.Entities
{
    public class RenovacaoEmprestimo
    {
        public const int RealizadoPorMaxLength = 100;

        public int Id { get; private set; }

        public int EmprestimoId { get; private set; }

        public Emprestimo Emprestimo { get; private set; } = default!;

        public DateTime DataRenovacaoUtc { get; private set; }

        public DateTime DataPrevistaAnterior { get; private set; }

        public DateTime NovaDataPrevista { get; private set; }

        public string RealizadoPor { get; private set; } = string.Empty;

        protected RenovacaoEmprestimo()
        {
        }

        public RenovacaoEmprestimo(
            Emprestimo emprestimo,
            DateTime dataPrevistaAnterior,
            DateTime novaDataPrevista,
            string realizadoPor)
        {
            if (emprestimo is null)
                throw new ArgumentNullException(nameof(emprestimo));

            if (novaDataPrevista.Date <= dataPrevistaAnterior.Date)
                throw new ArgumentException("A nova data prevista deve ser posterior à data prevista anterior.", nameof(novaDataPrevista));

            var ator = string.IsNullOrWhiteSpace(realizadoPor) ? "sistema" : realizadoPor.Trim();
            if (ator.Length > RealizadoPorMaxLength)
                ator = ator[..RealizadoPorMaxLength];

            Emprestimo = emprestimo;
            EmprestimoId = emprestimo.Id;
            DataRenovacaoUtc = DateTime.UtcNow;
            DataPrevistaAnterior = dataPrevistaAnterior.Date;
            NovaDataPrevista = novaDataPrevista.Date;
            RealizadoPor = ator;
        }
    }
}
