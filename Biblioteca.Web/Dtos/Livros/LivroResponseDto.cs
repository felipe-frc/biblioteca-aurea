namespace Biblioteca.Web.Dtos.Livros;

public sealed class LivroResponseDto
{
    public int Id { get; init; }

    public string Titulo { get; init; } = string.Empty;

    public string Autor { get; init; } = string.Empty;

    public string Editora { get; init; } = string.Empty;

    public string Edicao { get; init; } = string.Empty;

    public DateTime DataPublicacao { get; init; }

    public int NumeroPaginas { get; init; }

    public bool Disponivel { get; init; }

    public string? Subtitulo { get; init; }

    public string? Isbn10 { get; init; }

    public string? Isbn13 { get; init; }

    public string? Sinopse { get; init; }

    public string? Idioma { get; init; }

    public string? CapaUrl { get; init; }

    public DateTime DataCadastroUtc { get; init; }

    public int TotalExemplares { get; init; }

    public int ExemplaresDisponiveis { get; init; }

    public IReadOnlyList<string> Categorias { get; init; } = Array.Empty<string>();
}