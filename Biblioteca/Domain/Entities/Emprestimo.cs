using Biblioteca.Domain.Enums;

namespace Biblioteca.Domain.Entities
{
    /// <summary>
    /// Entidade que representa um empréstimo de livro para um usuário.
    /// </summary>
    public class Emprestimo
    {
        public int Id { get; private set; }

        public int LivroId { get; private set; }

        public Livro Livro { get; private set; } = default!;

        public int? ExemplarId { get; private set; }

        public Exemplar? Exemplar { get; private set; }

        public int UsuarioId { get; private set; }

        public Usuario Usuario { get; private set; } = default!;

        public DateTime DataEmprestimo { get; private set; }

        public DateTime DataPrevistaDevolucao { get; private set; }

        public DateTime? DataDevolucao { get; private set; }

        public StatusEmprestimo Status { get; private set; }

        public int QuantidadeRenovacoes { get; private set; }

        public ICollection<RenovacaoEmprestimo> Renovacoes { get; private set; } = new List<RenovacaoEmprestimo>();

        private Emprestimo()
        {
        }

        public Emprestimo(Livro livro, Usuario usuario, DateTime dataPrevistaDevolucao)
        {
            ValidarDados(livro, usuario, dataPrevistaDevolucao);

            livro.MarcarComoEmprestado();

            Livro = livro;
            Usuario = usuario;
            LivroId = livro.Id;
            UsuarioId = usuario.Id;
            DataEmprestimo = DateTime.Now;
            DataPrevistaDevolucao = dataPrevistaDevolucao.Date;
            Status = StatusEmprestimo.Ativo;
            QuantidadeRenovacoes = 0;
        }

        public Emprestimo(
            Exemplar exemplar,
            Usuario usuario,
            DateTime dataPrevistaDevolucao,
            bool permitirAPartirDeReservado = false)
        {
            if (exemplar is null)
                throw new ArgumentNullException(nameof(exemplar));

            if (usuario is null)
                throw new ArgumentNullException(nameof(usuario));

            if (dataPrevistaDevolucao.Date < DateTime.Today)
                throw new ArgumentException("A data prevista não pode ser anterior a hoje.", nameof(dataPrevistaDevolucao));

            if (dataPrevistaDevolucao.Date > DateTime.Today.AddDays(365))
                throw new ArgumentException("A data prevista não pode ultrapassar 365 dias a partir de hoje.", nameof(dataPrevistaDevolucao));

            exemplar.MarcarComoEmprestado(permitirAPartirDeReservado);

            Exemplar = exemplar;
            ExemplarId = exemplar.Id;
            LivroId = exemplar.LivroId;
            if (exemplar.Livro is not null)
                Livro = exemplar.Livro;
            Usuario = usuario;
            UsuarioId = usuario.Id;
            DataEmprestimo = DateTime.Now;
            DataPrevistaDevolucao = dataPrevistaDevolucao.Date;
            Status = StatusEmprestimo.Ativo;
            QuantidadeRenovacoes = 0;
        }

        public void Devolver()
        {
            if (DataDevolucao is not null)
                throw new InvalidOperationException("Empréstimo já foi devolvido.");

            DataDevolucao = DateTime.Now;

            if (Exemplar is not null)
            {
                Exemplar.MarcarComoDisponivel();
            }
            else if (Livro is not null)
            {
                Livro.MarcarComoDisponivel();
            }

            Status = DataDevolucao.Value.Date > DataPrevistaDevolucao.Date
                ? StatusEmprestimo.DevolvidoComAtraso
                : StatusEmprestimo.Devolvido;
        }

        public void DevolverPorExemplar(bool reservarParaProximaFila = false)
        {
            if (DataDevolucao is not null)
                throw new InvalidOperationException("Empréstimo já foi devolvido.");

            DataDevolucao = DateTime.Now;

            if (Exemplar is not null && !reservarParaProximaFila)
                Exemplar.MarcarComoDisponivel();

            Status = DataDevolucao.Value.Date > DataPrevistaDevolucao.Date
                ? StatusEmprestimo.DevolvidoComAtraso
                : StatusEmprestimo.Devolvido;
        }

        public RenovacaoEmprestimo Renovar(
            int diasExtensao,
            int maxRenovacoes,
            string realizadoPor,
            bool permitirEmAtraso = false,
            DateTime? dataReferencia = null)
        {
            if (DataDevolucao is not null)
                throw new InvalidOperationException("Não é possível renovar um empréstimo já devolvido.");

            if (diasExtensao <= 0)
                throw new ArgumentOutOfRangeException(nameof(diasExtensao), "Os dias de extensão devem ser maiores que zero.");

            var hoje = (dataReferencia ?? DateTime.Today).Date;

            if (!permitirEmAtraso && EstaAtrasado(hoje))
                throw new InvalidOperationException("Não é possível renovar um empréstimo em atraso.");

            if (QuantidadeRenovacoes >= maxRenovacoes)
                throw new InvalidOperationException($"Limite máximo de {maxRenovacoes} renovação(ões) atingido.");

            var dataAnterior = DataPrevistaDevolucao.Date;
            var baseCalculo = dataAnterior >= hoje ? dataAnterior : hoje;
            var novaData = baseCalculo.AddDays(diasExtensao);

            DataPrevistaDevolucao = novaData;
            QuantidadeRenovacoes++;
            Status = StatusEmprestimo.Ativo;

            var registro = new RenovacaoEmprestimo(this, dataAnterior, novaData, realizadoPor);
            Renovacoes.Add(registro);
            return registro;
        }

        public bool EstaAtrasado(DateTime dataReferencia)
        {
            DateTime dataComparacao = DataDevolucao?.Date ?? dataReferencia.Date;
            return dataComparacao > DataPrevistaDevolucao.Date;
        }

        public void AtualizarStatus(DateTime dataReferencia)
        {
            if (DataDevolucao is not null)
            {
                Status = DataDevolucao.Value.Date > DataPrevistaDevolucao.Date
                    ? StatusEmprestimo.DevolvidoComAtraso
                    : StatusEmprestimo.Devolvido;

                return;
            }

            Status = dataReferencia.Date > DataPrevistaDevolucao.Date
                ? StatusEmprestimo.Atrasado
                : StatusEmprestimo.Ativo;
        }

        private static void ValidarDados(Livro livro, Usuario usuario, DateTime dataPrevistaDevolucao)
        {
            if (livro is null)
                throw new ArgumentNullException(nameof(livro));

            if (usuario is null)
                throw new ArgumentNullException(nameof(usuario));

            if (dataPrevistaDevolucao.Date < DateTime.Today)
                throw new ArgumentException("A data prevista não pode ser anterior a hoje.", nameof(dataPrevistaDevolucao));

            if (dataPrevistaDevolucao.Date > DateTime.Today.AddDays(365))
                throw new ArgumentException("A data prevista não pode ultrapassar 365 dias a partir de hoje.", nameof(dataPrevistaDevolucao));
        }
    }
}
