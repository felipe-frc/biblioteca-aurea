using System.ComponentModel.DataAnnotations;
using Biblioteca.Domain.Entities;
using Biblioteca.Domain.Enums;

namespace Biblioteca.Web.Dtos.Circulacao;

public sealed class UsuarioRequestDto
{
    [Required(ErrorMessage = "O nome é obrigatório.")]
    [StringLength(Usuario.NomeMaxLength)]
    public string Nome { get; init; } = string.Empty;

    [Required(ErrorMessage = "O e-mail é obrigatório.")]
    [EmailAddress(ErrorMessage = "Informe um e-mail válido.")]
    [StringLength(Usuario.EmailMaxLength)]
    public string Email { get; init; } = string.Empty;
}

public sealed class UsuarioResponseDto
{
    public int Id { get; init; }

    public string Nome { get; init; } = string.Empty;

    public string Email { get; init; } = string.Empty;

    public bool PossuiAcessoLeitor { get; init; }

    public bool AcessoLeitorAtivo { get; init; }

    public int EmprestimosAtivos { get; init; }
}

public sealed class LeitorAcessoRequestDto
{
    [Required(ErrorMessage = "A senha é obrigatória.")]
    [StringLength(256)]
    public string Senha { get; init; } = string.Empty;
}

public sealed class LeitorAcessoStatusRequestDto
{
    public bool Ativo { get; init; }
}

public sealed class EmprestimoCreateRequestDto
{
    public int? LivroId { get; init; }

    public int? ExemplarId { get; init; }

    [Range(1, int.MaxValue)]
    public int UsuarioId { get; init; }

    public DateTime? DataPrevistaDevolucao { get; init; }
}

public sealed class EmprestimoResponseDto
{
    public int Id { get; init; }

    public int LivroId { get; init; }

    public string TituloLivro { get; init; } = string.Empty;

    public int? ExemplarId { get; init; }

    public string? CodigoPatrimonial { get; init; }

    public int UsuarioId { get; init; }

    public string NomeUsuario { get; init; } = string.Empty;

    public DateTime DataEmprestimo { get; init; }

    public DateTime DataPrevistaDevolucao { get; init; }

    public DateTime? DataDevolucao { get; init; }

    public StatusEmprestimo Status { get; init; }

    public int QuantidadeRenovacoes { get; init; }
}

public sealed class RenovacaoResponseDto
{
    public int Id { get; init; }

    public int EmprestimoId { get; init; }

    public DateTime DataRenovacaoUtc { get; init; }

    public DateTime DataPrevistaAnterior { get; init; }

    public DateTime NovaDataPrevista { get; init; }

    public string RealizadoPor { get; init; } = string.Empty;
}

public sealed class ReservaCreateRequestDto
{
    [Range(1, int.MaxValue)]
    public int LivroId { get; init; }

    public int? UsuarioId { get; init; }
}

public sealed class ReservaAtenderRequestDto
{
    public DateTime? DataPrevistaDevolucao { get; init; }
}

public sealed class ReservaResponseDto
{
    public int Id { get; init; }

    public int LivroId { get; init; }

    public string TituloLivro { get; init; } = string.Empty;

    public int UsuarioId { get; init; }

    public string NomeUsuario { get; init; } = string.Empty;

    public int? ExemplarId { get; init; }

    public string? CodigoPatrimonial { get; init; }

    public StatusReserva Status { get; init; }

    public DateTime DataCriacaoUtc { get; init; }

    public DateTime? DataDisponibilizacaoUtc { get; init; }

    public DateTime? DataExpiracaoRetiradaUtc { get; init; }

    public DateTime? DataConclusaoUtc { get; init; }
}

public sealed class LeitorPerfilResponseDto
{
    public int UsuarioId { get; init; }

    public string Nome { get; init; } = string.Empty;

    public string Email { get; init; } = string.Empty;

    public DateTime? UltimoLoginUtc { get; init; }

    public int EmprestimosAtivos { get; init; }

    public int EmprestimosAtrasados { get; init; }

    public int ReservasAtivas { get; init; }
}
