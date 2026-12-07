using Biblioteca.Domain.Enums;

namespace Biblioteca.Domain.Entities
{
    public class Reserva
    {
        public int Id { get; private set; }

        public int LivroId { get; private set; }

        public Livro Livro { get; private set; } = default!;

        public int UsuarioId { get; private set; }

        public Usuario Usuario { get; private set; } = default!;

        public int? ExemplarId { get; private set; }

        public Exemplar? Exemplar { get; private set; }

        public StatusReserva Status { get; private set; }

        public DateTime DataCriacaoUtc { get; private set; }

        public DateTime? DataDisponibilizacaoUtc { get; private set; }

        public DateTime? DataExpiracaoRetiradaUtc { get; private set; }

        public DateTime? DataConclusaoUtc { get; private set; }

        protected Reserva()
        {
        }

        public Reserva(int livroId, int usuarioId, DateTime? dataCriacaoUtc = null)
        {
            if (livroId <= 0)
                throw new ArgumentOutOfRangeException(nameof(livroId), "O ID do livro deve ser maior que zero.");

            if (usuarioId <= 0)
                throw new ArgumentOutOfRangeException(nameof(usuarioId), "O ID do usuário deve ser maior que zero.");

            LivroId = livroId;
            UsuarioId = usuarioId;
            Status = StatusReserva.Pendente;
            DataCriacaoUtc = dataCriacaoUtc ?? DateTime.UtcNow;
        }

        public bool EstaAtiva =>
            Status is StatusReserva.Pendente or StatusReserva.DisponivelParaRetirada;

        public bool EstaExpiradaParaRetirada(DateTime agoraUtc) =>
            Status == StatusReserva.DisponivelParaRetirada &&
            DataExpiracaoRetiradaUtc.HasValue &&
            DataExpiracaoRetiradaUtc.Value <= agoraUtc;

        public void DisponibilizarParaRetirada(Exemplar exemplar, TimeSpan prazoRetirada, DateTime agoraUtc)
        {
            if (exemplar is null)
                throw new ArgumentNullException(nameof(exemplar));

            if (exemplar.LivroId != LivroId)
                throw new InvalidOperationException("O exemplar informado não pertence à obra reservada.");

            if (Status != StatusReserva.Pendente)
                throw new InvalidOperationException($"Somente reservas pendentes podem ser disponibilizadas para retirada (status atual: '{Status}').");

            if (prazoRetirada <= TimeSpan.Zero)
                throw new ArgumentOutOfRangeException(nameof(prazoRetirada), "O prazo de retirada deve ser maior que zero.");

            exemplar.MarcarComoReservado();

            Exemplar = exemplar;
            ExemplarId = exemplar.Id;
            Status = StatusReserva.DisponivelParaRetirada;
            DataDisponibilizacaoUtc = agoraUtc;
            DataExpiracaoRetiradaUtc = agoraUtc.Add(prazoRetirada);
        }

        public void MarcarComoAtendida(DateTime agoraUtc)
        {
            if (Status != StatusReserva.DisponivelParaRetirada)
                throw new InvalidOperationException($"Somente reservas disponíveis para retirada podem ser atendidas (status atual: '{Status}').");

            if (EstaExpiradaParaRetirada(agoraUtc))
                throw new InvalidOperationException("O prazo de retirada desta reserva já expirou.");

            Status = StatusReserva.Atendida;
            DataConclusaoUtc = agoraUtc;
        }

        public void Cancelar(DateTime agoraUtc)
        {
            if (!EstaAtiva)
                throw new InvalidOperationException($"Não é possível cancelar uma reserva no status '{Status}'.");

            Status = StatusReserva.Cancelada;
            DataConclusaoUtc = agoraUtc;
            ExemplarId = null;
            Exemplar = null;
        }

        public void Expirar(DateTime agoraUtc)
        {
            if (Status != StatusReserva.DisponivelParaRetirada)
                throw new InvalidOperationException($"Somente reservas disponíveis para retirada podem expirar (status atual: '{Status}').");

            Status = StatusReserva.Expirada;
            DataConclusaoUtc = agoraUtc;
            ExemplarId = null;
            Exemplar = null;
        }
    }
}
