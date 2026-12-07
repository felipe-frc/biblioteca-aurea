using Biblioteca.Domain.Entities;
using Biblioteca.Web.Data;
using Biblioteca.Web.Data.UnitOfWork;

namespace Biblioteca.Web.Services
{
    public sealed class CategoriaAppService : ICategoriaAppService
    {
        private readonly BibliotecaDbContext _context;
        private readonly IUnitOfWork _unitOfWork;
        private readonly ICatalogoCacheVersionService _cacheVersionService;
        private readonly IAuditService? _auditService;

        public CategoriaAppService(
            BibliotecaDbContext context,
            IUnitOfWork unitOfWork,
            ICatalogoCacheVersionService cacheVersionService,
            IAuditService? auditService = null)
        {
            _context = context;
            _unitOfWork = unitOfWork;
            _cacheVersionService = cacheVersionService;
            _auditService = auditService;
        }

        public Categoria Criar(string nome, string? descricao = null)
        {
            var categoria = new Categoria(nome, descricao);

            if (_unitOfWork.Categorias.Any(c => c.NomeNormalizado == categoria.NomeNormalizado))
                throw new InvalidOperationException("Já existe uma categoria cadastrada com este nome.");

            _unitOfWork.Categorias.Add(categoria);
            _unitOfWork.SaveChanges();
            _cacheVersionService.Invalidate();
            _auditService?.Record("Categoria.Criar", nameof(Categoria), categoria.Id.ToString(), "Success", categoria.Nome);

            return categoria;
        }

        public Categoria Atualizar(int id, string nome, string? descricao = null)
        {
            var categoria = _unitOfWork.Categorias.GetById(id)
                ?? throw new InvalidOperationException("Categoria não encontrada.");

            var nomeNormalizado = (nome ?? string.Empty).Trim().ToUpperInvariant();
            if (_unitOfWork.Categorias.Any(c => c.Id != id && c.NomeNormalizado == nomeNormalizado))
                throw new InvalidOperationException("Já existe outra categoria cadastrada com este nome.");

            categoria.Atualizar(nome!, descricao);
            _unitOfWork.Categorias.Update(categoria);
            _unitOfWork.SaveChanges();
            _cacheVersionService.Invalidate();
            _auditService?.Record("Categoria.Atualizar", nameof(Categoria), categoria.Id.ToString(), "Success", categoria.Nome);

            return categoria;
        }

        public void Remover(int id)
        {
            var categoria = _unitOfWork.Categorias.GetById(id)
                ?? throw new InvalidOperationException("Categoria não encontrada.");

            if (_context.LivroCategorias.Any(lc => lc.CategoriaId == id))
                throw new InvalidOperationException("Não é possível excluir uma categoria vinculada a livros.");

            _unitOfWork.Categorias.Remove(categoria);
            _unitOfWork.SaveChanges();
            _cacheVersionService.Invalidate();
            _auditService?.Record("Categoria.Remover", nameof(Categoria), id.ToString(), "Success", categoria.Nome);
        }
    }
}
