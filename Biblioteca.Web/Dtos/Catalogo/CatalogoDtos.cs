using System.ComponentModel.DataAnnotations;
using Biblioteca.Domain.Entities;
using Biblioteca.Domain.Enums;

namespace Biblioteca.Web.Dtos.Catalogo;

public sealed class CategoriaRequestDto
{
    [Required(ErrorMessage = "O nome da categoria é obrigatório.")]
    [StringLength(Categoria.NomeMaxLength)]
    public string Nome { get; init; } = string.Empty;

    [StringLength(Categoria.DescricaoMaxLength)]
    public string? Descricao { get; init; }
}

public sealed class CategoriaResponseDto
{
    public int Id { get; init; }

    public string Nome { get; init; } = string.Empty;

    public string? Descricao { get; init; }

    public int TotalLivros { get; init; }

    public DateTime DataCadastroUtc { get; init; }
}

public sealed class ExemplarCreateRequestDto
{
    [Range(1, int.MaxValue)]
    public int LivroId { get; init; }

    [Required(ErrorMessage = "O código patrimonial é obrigatório.")]
    [StringLength(Exemplar.CodigoPatrimonialMaxLength)]
    public string CodigoPatrimonial { get; init; } = string.Empty;

    [StringLength(Exemplar.LocalizacaoMaxLength)]
    public string? Localizacao { get; init; }

    [StringLength(Exemplar.EstadoConservacaoMaxLength)]
    public string? EstadoConservacao { get; init; }

    public StatusExemplar StatusInicial { get; init; } = StatusExemplar.Disponivel;
}

public sealed class ExemplarUpdateRequestDto
{
    [StringLength(Exemplar.LocalizacaoMaxLength)]
    public string? Localizacao { get; init; }

    [StringLength(Exemplar.EstadoConservacaoMaxLength)]
    public string? EstadoConservacao { get; init; }
}

public sealed class ExemplarStatusRequestDto
{
    public StatusExemplar NovoStatus { get; init; }
}

public sealed class ExemplarResponseDto
{
    public int Id { get; init; }

    public int LivroId { get; init; }

    public string TituloLivro { get; init; } = string.Empty;

    public string CodigoPatrimonial { get; init; } = string.Empty;

    public string? Localizacao { get; init; }

    public string? EstadoConservacao { get; init; }

    public StatusExemplar Status { get; init; }

    public DateTime DataCadastroUtc { get; init; }
}
