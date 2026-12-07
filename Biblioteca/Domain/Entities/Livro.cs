using System;
using System.ComponentModel.DataAnnotations.Schema;
using Biblioteca.Domain.Services;

namespace Biblioteca.Domain.Entities
{
    public class Livro
    {
        public const int TituloMaxLength = 150;
        public const int SubtituloMaxLength = 150;
        public const int AutorMaxLength = 120;
        public const int EditoraMaxLength = 120;
        public const int EdicaoMaxLength = 50;
        public const int Isbn10MaxLength = 10;
        public const int Isbn13MaxLength = 13;
        public const int SinopseMaxLength = 2000;
        public const int IdiomaMaxLength = 50;
        public const int CapaUrlMaxLength = 500;
        public const string CapaPadraoUrl = "/images/colecao-livros.png";

        public int Id { get; private set; }

        public string Titulo { get; private set; } = string.Empty;

        public string? Subtitulo { get; private set; }

        public string Autor { get; private set; } = string.Empty;

        public string Editora { get; private set; } = string.Empty;

        public string Edicao { get; private set; } = string.Empty;

        public string? Isbn10 { get; private set; }

        public string? Isbn13 { get; private set; }

        public string? Sinopse { get; private set; }

        public string? Idioma { get; private set; }

        public string? CapaUrl { get; private set; }

        public DateTime DataPublicacao { get; private set; }

        public int NumeroPaginas { get; private set; }

        public bool Disponivel { get; private set; }

        public DateTime DataCadastroUtc { get; private set; }

        public ICollection<Exemplar> Exemplares { get; private set; } = new List<Exemplar>();

        public ICollection<LivroCategoria> LivroCategorias { get; private set; } = new List<LivroCategoria>();

        [NotMapped]
        public int AnoPublicacao => DataPublicacao.Year;

        [NotMapped]
        public string CapaUrlEfetiva => string.IsNullOrWhiteSpace(CapaUrl) ? CapaPadraoUrl : CapaUrl;

        protected Livro()
        {
        }

        public Livro(
            string titulo,
            string autor,
            string editora,
            string edicao,
            DateTime dataPublicacao,
            int numeroPaginas)
        {
            ValidarDados(titulo, autor, editora, edicao, dataPublicacao, numeroPaginas);

            Titulo = titulo.Trim();
            Autor = autor.Trim();
            Editora = editora.Trim();
            Edicao = edicao.Trim();
            DataPublicacao = dataPublicacao.Date;
            NumeroPaginas = numeroPaginas;
            Disponivel = true;
            DataCadastroUtc = DateTime.UtcNow;
        }

        public Livro(
            int id,
            string titulo,
            string autor,
            string editora,
            string edicao,
            DateTime dataPublicacao,
            int numeroPaginas)
            : this(titulo, autor, editora, edicao, dataPublicacao, numeroPaginas)
        {
            if (id <= 0)
                throw new ArgumentOutOfRangeException(nameof(id), "O ID deve ser maior que zero.");

            Id = id;
        }

        public Livro(string titulo, string autor, int anoPublicacao)
            : this(titulo, autor, "Não informada", "1ª edição", CriarDataPorAno(anoPublicacao), 1)
        {
        }

        public Livro(int id, string titulo, string autor, int anoPublicacao)
            : this(id, titulo, autor, "Não informada", "1ª edição", CriarDataPorAno(anoPublicacao), 1)
        {
        }

        public Livro(string titulo, string autor, string editora, string edicao)
            : this(titulo, autor, editora, edicao, DateTime.Today, 1)
        {
        }

        public Livro(int id, string titulo, string autor, string editora, string edicao)
            : this(id, titulo, autor, editora, edicao, DateTime.Today, 1)
        {
        }

        public void AtualizarDados(
            string titulo,
            string autor,
            string editora,
            string edicao,
            DateTime dataPublicacao,
            int numeroPaginas)
        {
            ValidarDados(titulo, autor, editora, edicao, dataPublicacao, numeroPaginas);

            Titulo = titulo.Trim();
            Autor = autor.Trim();
            Editora = editora.Trim();
            Edicao = edicao.Trim();
            DataPublicacao = dataPublicacao.Date;
            NumeroPaginas = numeroPaginas;
        }

        public void AtualizarDados(string titulo, string autor, int anoPublicacao)
        {
            AtualizarDados(
                titulo,
                autor,
                string.IsNullOrWhiteSpace(Editora) ? "Não informada" : Editora,
                string.IsNullOrWhiteSpace(Edicao) ? "1ª edição" : Edicao,
                CriarDataPorAno(anoPublicacao),
                NumeroPaginas <= 0 ? 1 : NumeroPaginas);
        }

        public void AtualizarMetadadosBibliograficos(
            string? subtitulo,
            string? isbn10,
            string? isbn13,
            string? sinopse,
            string? idioma,
            string? capaUrl)
        {
            Subtitulo = ValidarTextoOpcional(subtitulo, SubtituloMaxLength, nameof(subtitulo), "subtítulo");
            Sinopse = ValidarTextoOpcional(sinopse, SinopseMaxLength, nameof(sinopse), "sinopse");
            Idioma = ValidarTextoOpcional(idioma, IdiomaMaxLength, nameof(idioma), "idioma");

            var isbn10Norm = IsbnValidator.Normalize(isbn10);
            if (isbn10Norm is not null && !IsbnValidator.IsValidIsbn10(isbn10Norm))
                throw new ArgumentException("ISBN-10 inválido. Verifique o formato e o dígito verificador.", nameof(isbn10));

            var isbn13Norm = IsbnValidator.Normalize(isbn13);
            if (isbn13Norm is not null && !IsbnValidator.IsValidIsbn13(isbn13Norm))
                throw new ArgumentException("ISBN-13 inválido. Verifique o formato e o dígito verificador.", nameof(isbn13));

            Isbn10 = isbn10Norm;
            Isbn13 = isbn13Norm;
            CapaUrl = ValidarCapaUrl(capaUrl);
        }

        public void SincronizarDisponibilidade(bool possuiExemplarDisponivel)
        {
            Disponivel = possuiExemplarDisponivel;
        }

        public void MarcarComoEmprestado()
        {
            if (!Disponivel)
                throw new InvalidOperationException("O livro já está emprestado.");

            Disponivel = false;
        }

        public void MarcarComoDisponivel()
        {
            if (Disponivel)
                throw new InvalidOperationException("O livro já está disponível.");

            Disponivel = true;
        }

        private static DateTime CriarDataPorAno(int anoPublicacao)
        {
            if (anoPublicacao <= 0)
                throw new ArgumentException("O ano de publicação deve ser maior que zero.", nameof(anoPublicacao));

            if (anoPublicacao > DateTime.Today.Year)
                throw new ArgumentException("O ano de publicação não pode ser futuro.", nameof(anoPublicacao));

            return new DateTime(anoPublicacao, 1, 1);
        }

        private static void ValidarDados(
            string titulo,
            string autor,
            string editora,
            string edicao,
            DateTime dataPublicacao,
            int numeroPaginas)
        {
            ValidarTitulo(titulo);
            ValidarAutor(autor);
            ValidarEditora(editora);
            ValidarEdicao(edicao);
            ValidarDataPublicacao(dataPublicacao);
            ValidarNumeroPaginas(numeroPaginas);
        }

        private static void ValidarTitulo(string titulo)
        {
            if (string.IsNullOrWhiteSpace(titulo))
                throw new ArgumentException("O título do livro é obrigatório.", nameof(titulo));

            if (titulo.Trim().Length > TituloMaxLength)
                throw new ArgumentException($"O título deve ter no máximo {TituloMaxLength} caracteres.", nameof(titulo));
        }

        private static void ValidarAutor(string autor)
        {
            if (string.IsNullOrWhiteSpace(autor))
                throw new ArgumentException("O autor do livro é obrigatório.", nameof(autor));

            if (autor.Trim().Length > AutorMaxLength)
                throw new ArgumentException($"O autor deve ter no máximo {AutorMaxLength} caracteres.", nameof(autor));
        }

        private static void ValidarEditora(string editora)
        {
            if (string.IsNullOrWhiteSpace(editora))
                throw new ArgumentException("A editora do livro é obrigatória.", nameof(editora));

            if (editora.Trim().Length > EditoraMaxLength)
                throw new ArgumentException($"A editora deve ter no máximo {EditoraMaxLength} caracteres.", nameof(editora));
        }

        private static void ValidarEdicao(string edicao)
        {
            if (string.IsNullOrWhiteSpace(edicao))
                throw new ArgumentException("A edição do livro é obrigatória.", nameof(edicao));

            if (edicao.Trim().Length > EdicaoMaxLength)
                throw new ArgumentException($"A edição deve ter no máximo {EdicaoMaxLength} caracteres.", nameof(edicao));
        }

        private static void ValidarDataPublicacao(DateTime dataPublicacao)
        {
            if (dataPublicacao == default)
                throw new ArgumentException("A data de publicação é obrigatória.", nameof(dataPublicacao));

            if (dataPublicacao.Date > DateTime.Today)
                throw new ArgumentException("A data de publicação não pode ser futura.", nameof(dataPublicacao));
        }

        private static void ValidarNumeroPaginas(int numeroPaginas)
        {
            if (numeroPaginas <= 0)
                throw new ArgumentException("O número de páginas deve ser maior que zero.", nameof(numeroPaginas));
        }

        private static string? ValidarTextoOpcional(string? valor, int maxLength, string paramName, string label)
        {
            if (string.IsNullOrWhiteSpace(valor))
                return null;

            var trimmed = valor.Trim();
            if (trimmed.Length > maxLength)
                throw new ArgumentException($"O campo {label} deve ter no máximo {maxLength} caracteres.", paramName);

            return trimmed;
        }

        private static string? ValidarCapaUrl(string? capaUrl)
        {
            if (string.IsNullOrWhiteSpace(capaUrl))
                return null;

            var trimmed = capaUrl.Trim();
            if (trimmed.Length > CapaUrlMaxLength)
                throw new ArgumentException($"A URL da capa deve ter no máximo {CapaUrlMaxLength} caracteres.", nameof(capaUrl));

            if (!Uri.TryCreate(trimmed, UriKind.Absolute, out var uri) ||
                !string.Equals(uri.Scheme, Uri.UriSchemeHttps, StringComparison.OrdinalIgnoreCase))
            {
                throw new ArgumentException("A URL da capa deve ser um endereço HTTPS válido.", nameof(capaUrl));
            }

            return uri.ToString();
        }
    }
}
