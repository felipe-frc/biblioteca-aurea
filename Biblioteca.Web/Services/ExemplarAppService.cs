using Biblioteca.Domain.Entities;
using Biblioteca.Domain.Enums;
using Biblioteca.Web.Constants;
using Biblioteca.Web.Data.UnitOfWork;

namespace Biblioteca.Web.Services
{
    public sealed class ExemplarAppService : IExemplarAppService
    {
        private readonly IUnitOfWork _unitOfWork;
        private readonly ICatalogoCacheVersionService _cacheVersionService;
        private readonly IAuditService? _auditService;

        public ExemplarAppService(
            IUnitOfWork unitOfWork,
            ICatalogoCacheVersionService cacheVersionService,
            IAuditService? auditService = null)
        {
            _unitOfWork = unitOfWork;
            _cacheVersionService = cacheVersionService;
            _auditService = auditService;
        }

        public Exemplar Criar(
            int livroId,
            string codigoPatrimonial,
            string? localizacao = null,
            string? estadoConservacao = null,
            StatusExemplar statusInicial = StatusExemplar.Disponivel)
        {
            return _unitOfWork.ExecuteInTransaction(() =>
            {
                var livro = _unitOfWork.Livros.GetById(livroId)
                    ?? throw new InvalidOperationException(Messages.ErroLivroNaoEncontrado);

                var exemplar = new Exemplar(livro, codigoPatrimonial, localizacao, estadoConservacao, statusInicial);

                if (_unitOfWork.Exemplares.Any(e => e.CodigoPatrimonial == exemplar.CodigoPatrimonial))
                    throw new InvalidOperationException("Já existe um exemplar cadastrado com este código patrimonial.");

                _unitOfWork.Exemplares.Add(exemplar);
                _unitOfWork.SaveChanges();

                SincronizarDisponibilidadeLivro(livro);
                _unitOfWork.SaveChanges();

                _cacheVersionService.Invalidate();
                _auditService?.Record("Exemplar.Criar", nameof(Exemplar), exemplar.Id.ToString(), "Success", exemplar.CodigoPatrimonial);

                return exemplar;
            });
        }

        public Exemplar Atualizar(int id, string? localizacao, string? estadoConservacao)
        {
            var exemplar = _unitOfWork.Exemplares.GetById(id)
                ?? throw new InvalidOperationException("Exemplar não encontrado.");

            exemplar.AtualizarDetalhes(localizacao, estadoConservacao);
            _unitOfWork.Exemplares.Update(exemplar);
            _unitOfWork.SaveChanges();

            _auditService?.Record("Exemplar.Atualizar", nameof(Exemplar), exemplar.Id.ToString(), "Success", exemplar.CodigoPatrimonial);
            return exemplar;
        }

        public Exemplar AlterarStatus(int id, StatusExemplar novoStatus)
        {
            return _unitOfWork.ExecuteInTransaction(() =>
            {
                var exemplar = _unitOfWork.Exemplares.GetById(id)
                    ?? throw new InvalidOperationException("Exemplar não encontrado.");

                exemplar.AlterarStatusAdministrativo(novoStatus);
                _unitOfWork.Exemplares.Update(exemplar);
                _unitOfWork.SaveChanges();

                var livro = _unitOfWork.Livros.GetById(exemplar.LivroId);
                if (livro is not null)
                {
                    SincronizarDisponibilidadeLivro(livro);
                    _unitOfWork.SaveChanges();
                }

                _cacheVersionService.Invalidate();
                _auditService?.Record("Exemplar.AlterarStatus", nameof(Exemplar), exemplar.Id.ToString(), "Success", $"{exemplar.CodigoPatrimonial} -> {novoStatus}");

                return exemplar;
            });
        }

        private void SincronizarDisponibilidadeLivro(Livro livro)
        {
            var possuiDisponivel = _unitOfWork.Exemplares.Any(e =>
                e.LivroId == livro.Id && e.Status == StatusExemplar.Disponivel);

            livro.SincronizarDisponibilidade(possuiDisponivel);
            _unitOfWork.Livros.Update(livro);
        }
    }
}
