using Biblioteca.Domain.Entities;
using Biblioteca.Web.Constants;
using Biblioteca.Web.Data.UnitOfWork;

namespace Biblioteca.Web.Services
{
    public class LivroAppService : ILivroAppService
    {
        private readonly IUnitOfWork _unitOfWork;
        private readonly ICatalogoCacheVersionService _catalogoCacheVersionService;

        public LivroAppService(
            IUnitOfWork unitOfWork,
            ICatalogoCacheVersionService catalogoCacheVersionService)
        {
            _unitOfWork = unitOfWork;
            _catalogoCacheVersionService = catalogoCacheVersionService;
        }

        public Livro Criar(
            string titulo,
            string autor,
            string editora,
            string edicao,
            DateTime dataPublicacao,
            int numeroPaginas)
        {
            var livro = new Livro(
                titulo,
                autor,
                editora,
                edicao,
                dataPublicacao,
                numeroPaginas);

            _unitOfWork.Livros.Add(livro);
            _unitOfWork.SaveChanges();
            _catalogoCacheVersionService.Invalidate();

            return livro;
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

            return livro;
        }

        public void Remover(int id)
        {
            var livro = _unitOfWork.Livros.GetById(id);

            if (livro is null)
                throw new InvalidOperationException(Messages.ErroLivroNaoEncontrado);

            var temEmprestimoRelacionado = _unitOfWork.Emprestimos.Any(e => e.LivroId == id);

            if (temEmprestimoRelacionado)
                throw new InvalidOperationException(Messages.ErroLivroComEmprestimo);

            _unitOfWork.Livros.Remove(livro);
            _unitOfWork.SaveChanges();
            _catalogoCacheVersionService.Invalidate();
        }
    }
}
