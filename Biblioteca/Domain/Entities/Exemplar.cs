using Biblioteca.Domain.Enums;

namespace Biblioteca.Domain.Entities
{
    public class Exemplar
    {
        public const int CodigoPatrimonialMaxLength = 64;
        public const int LocalizacaoMaxLength = 120;
        public const int EstadoConservacaoMaxLength = 80;

        public int Id { get; private set; }

        public int LivroId { get; private set; }

        public Livro Livro { get; private set; } = default!;

        public string CodigoPatrimonial { get; private set; } = string.Empty;

        public string? Localizacao { get; private set; }

        public string? EstadoConservacao { get; private set; }

        public StatusExemplar Status { get; private set; }

        public DateTime DataCadastroUtc { get; private set; }

        protected Exemplar()
        {
        }

        public Exemplar(
            int livroId,
            string codigoPatrimonial,
            string? localizacao = null,
            string? estadoConservacao = null,
            StatusExemplar statusInicial = StatusExemplar.Disponivel)
        {
            if (livroId <= 0)
                throw new ArgumentOutOfRangeException(nameof(livroId), "O ID do livro deve ser maior que zero.");

            ValidarCodigoPatrimonial(codigoPatrimonial);
            ValidarDetalhes(localizacao, estadoConservacao);

            if (statusInicial is StatusExemplar.Emprestado or StatusExemplar.Reservado)
                throw new ArgumentException("Um novo exemplar não pode ser cadastrado diretamente como emprestado ou reservado.", nameof(statusInicial));

            LivroId = livroId;
            CodigoPatrimonial = codigoPatrimonial.Trim().ToUpperInvariant();
            Localizacao = NormalizarOpcional(localizacao);
            EstadoConservacao = NormalizarOpcional(estadoConservacao);
            Status = statusInicial;
            DataCadastroUtc = DateTime.UtcNow;
        }

        public Exemplar(
            Livro livro,
            string codigoPatrimonial,
            string? localizacao = null,
            string? estadoConservacao = null,
            StatusExemplar statusInicial = StatusExemplar.Disponivel)
        {
            if (livro is null)
                throw new ArgumentNullException(nameof(livro));

            ValidarCodigoPatrimonial(codigoPatrimonial);
            ValidarDetalhes(localizacao, estadoConservacao);

            if (statusInicial is StatusExemplar.Emprestado or StatusExemplar.Reservado)
                throw new ArgumentException("Um novo exemplar não pode ser cadastrado diretamente como emprestado ou reservado.", nameof(statusInicial));

            Livro = livro;
            LivroId = livro.Id;
            CodigoPatrimonial = codigoPatrimonial.Trim().ToUpperInvariant();
            Localizacao = NormalizarOpcional(localizacao);
            EstadoConservacao = NormalizarOpcional(estadoConservacao);
            Status = statusInicial;
            DataCadastroUtc = DateTime.UtcNow;
        }

        public bool EstaDisponivelParaEmprestimo => Status == StatusExemplar.Disponivel;

        public void AtualizarDetalhes(string? localizacao, string? estadoConservacao)
        {
            ValidarDetalhes(localizacao, estadoConservacao);
            Localizacao = NormalizarOpcional(localizacao);
            EstadoConservacao = NormalizarOpcional(estadoConservacao);
        }

        public void MarcarComoEmprestado(bool permitirAPartirDeReservado = false)
        {
            if (Status == StatusExemplar.Disponivel)
            {
                Status = StatusExemplar.Emprestado;
                return;
            }

            if (permitirAPartirDeReservado && Status == StatusExemplar.Reservado)
            {
                Status = StatusExemplar.Emprestado;
                return;
            }

            throw new InvalidOperationException(
                $"Não é possível emprestar o exemplar '{CodigoPatrimonial}' no status atual '{Status}'.");
        }

        public void MarcarComoReservado()
        {
            if (Status != StatusExemplar.Disponivel && Status != StatusExemplar.Emprestado)
            {
                throw new InvalidOperationException(
                    $"Não é possível reservar o exemplar '{CodigoPatrimonial}' no status atual '{Status}'.");
            }

            Status = StatusExemplar.Reservado;
        }

        public void MarcarComoDisponivel()
        {
            if (Status == StatusExemplar.Disponivel)
                return;

            Status = StatusExemplar.Disponivel;
        }

        public void EnviarParaManutencao()
        {
            if (Status is StatusExemplar.Emprestado or StatusExemplar.Reservado)
            {
                throw new InvalidOperationException(
                    $"Não é possível enviar o exemplar '{CodigoPatrimonial}' para manutenção enquanto estiver '{Status}'.");
            }

            Status = StatusExemplar.EmManutencao;
        }

        public void Inativar()
        {
            if (Status is StatusExemplar.Emprestado or StatusExemplar.Reservado)
            {
                throw new InvalidOperationException(
                    $"Não é possível inativar o exemplar '{CodigoPatrimonial}' enquanto estiver '{Status}'.");
            }

            Status = StatusExemplar.Inativo;
        }

        public void AlterarStatusAdministrativo(StatusExemplar novoStatus)
        {
            switch (novoStatus)
            {
                case StatusExemplar.Disponivel:
                    if (Status is StatusExemplar.Emprestado or StatusExemplar.Reservado)
                    {
                        throw new InvalidOperationException(
                            $"Não é possível alterar manualmente o status do exemplar '{CodigoPatrimonial}' a partir de '{Status}'. Utilize o fluxo de devolução ou cancelamento de reserva.");
                    }
                    MarcarComoDisponivel();
                    break;

                case StatusExemplar.EmManutencao:
                    EnviarParaManutencao();
                    break;

                case StatusExemplar.Inativo:
                    Inativar();
                    break;

                default:
                    throw new InvalidOperationException(
                        $"O status '{novoStatus}' é controlado exclusivamente pelos fluxos de empréstimo e reserva.");
            }
        }

        private static void ValidarCodigoPatrimonial(string codigoPatrimonial)
        {
            if (string.IsNullOrWhiteSpace(codigoPatrimonial))
                throw new ArgumentException("O código patrimonial do exemplar é obrigatório.", nameof(codigoPatrimonial));

            if (codigoPatrimonial.Trim().Length > CodigoPatrimonialMaxLength)
                throw new ArgumentException(
                    $"O código patrimonial deve ter no máximo {CodigoPatrimonialMaxLength} caracteres.",
                    nameof(codigoPatrimonial));
        }

        private static void ValidarDetalhes(string? localizacao, string? estadoConservacao)
        {
            if (!string.IsNullOrWhiteSpace(localizacao) && localizacao.Trim().Length > LocalizacaoMaxLength)
                throw new ArgumentException(
                    $"A localização deve ter no máximo {LocalizacaoMaxLength} caracteres.",
                    nameof(localizacao));

            if (!string.IsNullOrWhiteSpace(estadoConservacao) && estadoConservacao.Trim().Length > EstadoConservacaoMaxLength)
                throw new ArgumentException(
                    $"O estado de conservação deve ter no máximo {EstadoConservacaoMaxLength} caracteres.",
                    nameof(estadoConservacao));
        }

        private static string? NormalizarOpcional(string? value) =>
            string.IsNullOrWhiteSpace(value) ? null : value.Trim();
    }
}
