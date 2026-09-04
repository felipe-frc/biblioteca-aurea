using System.ComponentModel.DataAnnotations;
using Biblioteca.Domain.Entities;

namespace Biblioteca.Web.Dtos.Livros;

public sealed class LivroRequestDto
{
    [Required(ErrorMessage = "O título é obrigatório.")]
    [StringLength(
        Livro.TituloMaxLength,
        ErrorMessage = "O título deve ter no máximo {1} caracteres.")]
    public string Titulo { get; init; } = string.Empty;

    [Required(ErrorMessage = "O autor é obrigatório.")]
    [StringLength(
        Livro.AutorMaxLength,
        ErrorMessage = "O autor deve ter no máximo {1} caracteres.")]
    public string Autor { get; init; } = string.Empty;

    [Required(ErrorMessage = "A editora é obrigatória.")]
    [StringLength(
        Livro.EditoraMaxLength,
        ErrorMessage = "A editora deve ter no máximo {1} caracteres.")]
    public string Editora { get; init; } = string.Empty;

    [Required(ErrorMessage = "A edição é obrigatória.")]
    [StringLength(
        Livro.EdicaoMaxLength,
        ErrorMessage = "A edição deve ter no máximo {1} caracteres.")]
    public string Edicao { get; init; } = string.Empty;

    public DateTime DataPublicacao { get; init; }

    [Range(
        1,
        int.MaxValue,
        ErrorMessage = "O número de páginas deve ser maior que zero.")]
    public int NumeroPaginas { get; init; }
}