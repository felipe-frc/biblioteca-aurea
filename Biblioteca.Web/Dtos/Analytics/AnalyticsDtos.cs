using Biblioteca.Domain.Enums;

namespace Biblioteca.Web.Dtos.Analytics;

public sealed class DashboardApiResponseDto
{
    public int TotalObras { get; init; }

    public int TotalExemplares { get; init; }

    public int ExemplaresDisponiveis { get; init; }

    public int ExemplaresEmprestados { get; init; }

    public int ExemplaresReservados { get; init; }

    public int ExemplaresEmManutencao { get; init; }

    public int TotalLeitoresCadastrados { get; init; }

    public int LeitoresComAcessoAtivo { get; init; }

    public int EmprestimosAtivos { get; init; }

    public int EmprestimosAtrasados { get; init; }

    public int EmprestimosDevolvidos { get; init; }

    public int ReservasPendentes { get; init; }

    public int ReservasDisponiveisRetirada { get; init; }

    public IReadOnlyList<MovimentacaoRecenteDto> MovimentacoesRecentes { get; init; } = Array.Empty<MovimentacaoRecenteDto>();

    public IReadOnlyList<VencimentoProximoDto> ProximosVencimentos { get; init; } = Array.Empty<VencimentoProximoDto>();
}

public sealed class MovimentacaoRecenteDto
{
    public int EmprestimoId { get; init; }

    public string TituloLivro { get; init; } = string.Empty;

    public string? CodigoPatrimonial { get; init; }

    public string NomeUsuario { get; init; } = string.Empty;

    public DateTime DataEmprestimo { get; init; }

    public DateTime DataPrevistaDevolucao { get; init; }

    public DateTime? DataDevolucao { get; init; }

    public StatusEmprestimo Status { get; init; }
}

public sealed class VencimentoProximoDto
{
    public int EmprestimoId { get; init; }

    public string TituloLivro { get; init; } = string.Empty;

    public string NomeUsuario { get; init; } = string.Empty;

    public DateTime DataPrevistaDevolucao { get; init; }

    public int DiasRestantes { get; init; }
}

public sealed class RelatorioPeriodoDto
{
    public DateTime Inicio { get; init; }

    public DateTime Fim { get; init; }

    public int Total { get; init; }

    public IReadOnlyList<MovimentacaoRecenteDto> Itens { get; init; } = Array.Empty<MovimentacaoRecenteDto>();
}

public sealed class ObraMaisEmprestadaDto
{
    public int LivroId { get; init; }

    public string Titulo { get; init; } = string.Empty;

    public string Autor { get; init; } = string.Empty;

    public int TotalEmprestimos { get; init; }
}

public sealed class AcervoPorCategoriaDto
{
    public int CategoriaId { get; init; }

    public string NomeCategoria { get; init; } = string.Empty;

    public int TotalObras { get; init; }
}

public sealed class DisponibilidadeAcervoDto
{
    public int TotalObras { get; init; }

    public int ObrasComExemplarDisponivel { get; init; }

    public int TotalExemplares { get; init; }

    public int Disponiveis { get; init; }

    public int Emprestados { get; init; }

    public int Reservados { get; init; }

    public int EmManutencao { get; init; }

    public int Inativos { get; init; }
}

public sealed class RelatorioReservasDto
{
    public int Total { get; init; }

    public int Pendentes { get; init; }

    public int DisponiveisParaRetirada { get; init; }

    public int Atendidas { get; init; }

    public int Canceladas { get; init; }

    public int Expiradas { get; init; }
}

public sealed class IndicadoresUtilizacaoDto
{
    public DateTime Inicio { get; init; }

    public DateTime Fim { get; init; }

    public int EmprestimosNoPeriodo { get; init; }

    public int DevolucoesNoPeriodo { get; init; }

    public int RenovacoesNoPeriodo { get; init; }

    public int ReservasNoPeriodo { get; init; }

    public double TaxaOcupacaoExemplaresPercentual { get; init; }
}

public sealed class AuditLogResponseDto
{
    public long Id { get; init; }

    public string OperationType { get; init; } = string.Empty;

    public DateTime OccurredAtUtc { get; init; }

    public string? ActorIdentifier { get; init; }

    public string? ActorRole { get; init; }

    public string EntityName { get; init; } = string.Empty;

    public string? EntityId { get; init; }

    public string? CorrelationId { get; init; }

    public string Outcome { get; init; } = string.Empty;

    public string? Summary { get; init; }
}
