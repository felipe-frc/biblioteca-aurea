using Biblioteca.Domain.Entities;
using Biblioteca.Domain.Enums;
using Biblioteca.Web.Constants;
using Biblioteca.Web.Data;
using Biblioteca.Web.Data.UnitOfWork;
using Microsoft.EntityFrameworkCore;

namespace Biblioteca.Web.Services
{
    public class LivroAppService : ILivroAppService
    {
        private readonly IUnitOfWork _unitOfWork;
        private readonly ICatalogoCacheVersionService _catalogoCacheVersionService;
        private readonly BibliotecaDbContext? _context;
        private readonly IAuditService? _auditService;

        public LivroAppService(
            IUnitOfWork unitOfWork,
            ICatalogoCacheVersionService catalogoCacheVersionService,
            BibliotecaDbContext? context = null,
            IAuditService? auditService = null)
        {
            _unitOfWork = unitOfWork;
            _catalogoCacheVersionService = catalogoCacheVersionService;
            _context = context;
            _auditService = auditService;
        }

        public Livro Criar(
            string titulo,
            string autor,
            string editora,
            string edicao,
            DateTime dataPublicacao,
            int numeroPaginas)
        {
            return Criar(
                titulo,
                autor,
                editora,
                edicao,
                dataPublicacao,
                numeroPaginas,
                subtitulo: null,
                isbn10: null,
                isbn13: null,
                sinopse: null,
                idioma: null,
                capaUrl: null,
                categoriaIds: null);
        }

        public Livro Criar(
            string titulo,
            string autor,
            string editora,
            string edicao,
            DateTime dataPublicacao,
            int numeroPaginas,
            string? subtitulo,
            string? isbn10,
            string? isbn13,
            string? sinopse,
            string? idioma,
            string? capaUrl,
            IReadOnlyCollection<int>? categoriaIds)
        {
            return _unitOfWork.ExecuteInTransaction(() =>
            {
                var livro = new Livro(
                    titulo,
                    autor,
                    editora,
                    edicao,
                    dataPublicacao,
                    numeroPaginas);

                livro.AtualizarMetadadosBibliograficos(
                    subtitulo,
                    isbn10,
                    isbn13,
                    sinopse,
                    idioma,
                    capaUrl);

                ValidarIsbnUnico(livro.Isbn10, livro.Isbn13, livroIdIgnorado: null);

                _unitOfWork.Livros.Add(livro);
                _unitOfWork.SaveChanges();

                var exemplarInicial = new Exemplar(
                    livro,
                    $"EX-{livro.Id:D6}-01",
                    statusInicial: StatusExemplar.Disponivel);

                _unitOfWork.Exemplares.Add(exemplarInicial);

                if (categoriaIds is { Count: > 0 } && _context is not null)
                {
                    SincronizarCategorias(livro.Id, categoriaIds);
                }

                _unitOfWork.SaveChanges();
                _catalogoCacheVersionService.Invalidate();
                _auditService?.Record("Livro.Criar", nameof(Livro), livro.Id.ToString(), "Success", livro.Titulo);

                return livro;
            });
        }

        public Livro Atualizar(
            int id,
            string titulo,
            string autor,
            string editora,
            string edicao,
            DateTime dataPublicacao,
            int numeroPaginas)
        {
            var livro = _unitOfWork.Livros.GetById(id);

            if (livro is null)
                throw new InvalidOperationException(Messages.ErroLivroNaoEncontrado);

            livro.AtualizarDados(
                titulo,
                autor,
                editora,
                edicao,
                dataPublicacao,
                numeroPaginas);

            _unitOfWork.Livros.Update(livro);
            _unitOfWork.SaveChanges();
            _catalogoCacheVersionService.Invalidate();
            _auditService?.Record("Livro.Atualizar", nameof(Livro), livro.Id.ToString(), "Success", livro.Titulo);

            return livro;
        }

        public Livro Atualizar(
            int id,
            string titulo,
            string autor,
            string editora,
            string edicao,
            DateTime dataPublicacao,
            int numeroPaginas,
            string? subtitulo,
            string? isbn10,
            string? isbn13,
            string? sinopse,
            string? idioma,
            string? capaUrl,
            IReadOnlyCollection<int>? categoriaIds)
        {
            return _unitOfWork.ExecuteInTransaction(() =>
            {
                var livro = _unitOfWork.Livros.GetById(id)
                    ?? throw new InvalidOperationException(Messages.ErroLivroNaoEncontrado);

                livro.AtualizarDados(
                    titulo,
                    autor,
                    editora,
                    edicao,
                    dataPublicacao,
                    numeroPaginas);

                livro.AtualizarMetadadosBibliograficos(
                    subtitulo,
                    isbn10,
                    isbn13,
                    sinopse,
                    idioma,
                    capaUrl);

                ValidarIsbnUnico(livro.Isbn10, livro.Isbn13, livroIdIgnorado: id);

                _unitOfWork.Livros.Update(livro);

                if (categoriaIds is not null && _context is not null)
                {
                    SincronizarCategorias(id, categoriaIds);
                }

                _unitOfWork.SaveChanges();
                _catalogoCacheVersionService.Invalidate();
                _auditService?.Record("Livro.Atualizar", nameof(Livro), livro.Id.ToString(), "Success", livro.Titulo);

                return livro;
            });
        }

        public void Remover(int id)
        {
            _unitOfWork.ExecuteInTransaction(() =>
            {
                var livro = _unitOfWork.Livros.GetById(id);

                if (livro is null)
                    throw new InvalidOperationException(Messages.ErroLivroNaoEncontrado);

                var temEmprestimoRelacionado = _unitOfWork.Emprestimos.Any(e => e.LivroId == id);

                if (temEmprestimoRelacionado)
                    throw new InvalidOperationException(Messages.ErroLivroComEmprestimo);

                var temReservaRelacionada = _unitOfWork.Reservas.Any(r => r.LivroId == id);

                if (temReservaRelacionada)
                    throw new InvalidOperationException("Não é possível excluir este livro porque ele possui reservas registradas.");

                var exemplares = _unitOfWork.Exemplares
                    .Query()
                    .Where(e => e.LivroId == id)
                    .ToList();

                foreach (var exemplar in exemplares)
                {
                    _unitOfWork.Exemplares.Remove(exemplar);
                }

                _unitOfWork.Livros.Remove(livro);
                _unitOfWork.SaveChanges();
                _catalogoCacheVersionService.Invalidate();
                _auditService?.Record("Livro.Remover", nameof(Livro), id.ToString(), "Success", livro.Titulo);
            });
        }

        private void ValidarIsbnUnico(string? isbn10, string? isbn13, int? livroIdIgnorado)
        {
            if (isbn10 is not null &&
                _unitOfWork.Livros.Any(l => l.Isbn10 == isbn10 && (!livroIdIgnorado.HasValue || l.Id != livroIdIgnorado.Value)))
            {
                throw new InvalidOperationException("Já existe outro livro cadastrado com este ISBN-10.");
            }

            if (isbn13 is not null &&
                _unitOfWork.Livros.Any(l => l.Isbn13 == isbn13 && (!livroIdIgnorado.HasValue || l.Id != livroIdIgnorado.Value)))
            {
                throw new InvalidOperationException("Já existe outro livro cadastrado com este ISBN-13.");
            }
        }

        private void SincronizarCategorias(int livroId, IReadOnlyCollection<int> categoriaIds)
        {
            var idsUnicos = categoriaIds.Distinct().ToList();

            if (idsUnicos.Count > 0)
            {
                var existentes = _context!.Categorias
                    .AsNoTracking()
                    .Where(c => idsUnicos.Contains(c.Id))
                    .Select(c => c.Id)
                    .ToList();

                if (existentes.Count != idsUnicos.Count)
                    throw new ArgumentException("Uma ou mais categorias informadas não foram encontradas.", nameof(categoriaIds));
            }

            var atuais = _context!.LivroCategorias
                .Where(lc => lc.LivroId == livroId)
                .ToList();

            _context.LivroCategorias.RemoveRange(atuais);

            foreach (var categoriaId in idsUnicos)
            {
                _context.LivroCategorias.Add(new LivroCategoria(livroId, categoriaId));
            }
        }
    }
}
