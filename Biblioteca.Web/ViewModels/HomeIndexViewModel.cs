using System.Globalization;
using System.Text;
using Biblioteca.Domain.Entities;

namespace Biblioteca.Web.ViewModels;

public sealed class HomeIndexViewModel
{
    // Editorial presentation only. IDs and availability always come from persisted categories.
    private static readonly (string Nome, string Tema, string Frase)[] Colecao =
    [
        ("Romance", "romance", "Vidas que se encontram. Histórias que ficam."),
        ("Fantasia", "fantasia", "Há mundos que só existem depois da primeira página."),
        ("Ficção científica", "ficcao", "Outras possibilidades para o que ainda está por vir."),
        ("Mistério e suspense", "misterio", "A próxima página guarda uma nova pergunta."),
        ("Terror", "terror", "Para atravessar o lado mais escuro da imaginação."),
        ("Aventura", "aventura", "O extraordinário começa onde termina o conhecido."),
        ("Clássicos da literatura", "classicos", "Livros que continuam conversando com o presente."),
        ("Infantojuvenil", "infantojuvenil", "Grandes descobertas para as primeiras leituras.")
    ];

    public IReadOnlyList<HomeCategoriaViewModel> Categorias { get; init; } = [];

    public static HomeIndexViewModel Criar(IEnumerable<Categoria> categorias)
    {
        var reais = categorias.ToList();
        var principais = Colecao.Select(item =>
        {
            var real = reais.FirstOrDefault(c => Normalizar(c.Nome) == Normalizar(item.Nome));
            return new HomeCategoriaViewModel(item.Nome, item.Tema, item.Frase, real?.Id);
        }).ToList();
        var idsPrincipais = principais.Where(c => c.Id.HasValue).Select(c => c.Id!.Value).ToHashSet();
        principais.AddRange(reais.Where(c => !idsPrincipais.Contains(c.Id)).OrderBy(c => c.Nome)
            .Select(c => new HomeCategoriaViewModel(c.Nome, "classicos", c.Descricao ?? "Descubra outras leituras do acervo.", c.Id)));
        return new HomeIndexViewModel { Categorias = principais };
    }

    private static string Normalizar(string nome) => new(nome.Normalize(NormalizationForm.FormD)
        .Where(c => CharUnicodeInfo.GetUnicodeCategory(c) != UnicodeCategory.NonSpacingMark && char.IsLetterOrDigit(c))
        .Select(char.ToLowerInvariant).ToArray());
}

public sealed record HomeCategoriaViewModel(string Nome, string Tema, string Frase, int? Id);
