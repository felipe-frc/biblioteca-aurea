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
}