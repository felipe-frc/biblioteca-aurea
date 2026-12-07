using Biblioteca.Domain.Entities;
using Biblioteca.Domain.Enums;
using Biblioteca.Web.Configuration;
using Biblioteca.Web.Constants;
using Biblioteca.Web.Data.UnitOfWork;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Biblioteca.Web.Services
{
    public sealed class ReservaAppService : IReservaAppService
    {
        private readonly IUnitOfWork _unitOfWork;
        private readonly BibliotecaPoliciesOptions _policies;
        private readonly ICatalogoCacheVersionService? _cacheVersionService;
        private readonly IAuditService? _auditService;

        public ReservaAppService(
            IUnitOfWork unitOfWork,
            IOptions<BibliotecaPoliciesOptions>? policies = null,
            ICatalogoCacheVersionService? cacheVersionService = null,
            IAuditService? auditService = null)
        {
            _unitOfWork = unitOfWork;
            _policies = policies?.Value ?? new BibliotecaPoliciesOptions();
            _cacheVersionService = cacheVersionService;
            _auditService = auditService;
        }

        public Reserva Criar(int livroId, int usuarioId)
        {
            try
            {
                return _unitOfWork.ExecuteInTransaction(() =>
                {
                    var livro = _unitOfWork.Livros.GetById(livroId)
                        ?? throw new InvalidOperationException(Messages.ErroLivroNaoEncontrado);

                    var usuario = _unitOfWork.Usuarios.GetById(usuarioId)
                        ?? throw new InvalidOperationException(Messages.ErroUsuarioNaoEncontrado);

                    var agoraUtc = DateTime.UtcNow;
                    ProcessarExpiracoesInterno(livroId, agoraUtc);

                    bool usuarioPossuiAtraso = _unitOfWork.Emprestimos.Any(e =>
                        e.UsuarioId == usuarioId &&
                        e.DataDevolucao == null &&
                        e.DataPrevistaDevolucao.Date < DateTime.Today);

                    if (usuarioPossuiAtraso)
                        throw new InvalidOperationException(Messages.ErroUsuarioPossuiEmprestimoAtrasado);

                    bool usuarioPossuiEmprestimoAtivo = _unitOfWork.Emprestimos.Any(e =>
                        e.UsuarioId == usuarioId &&
                        e.LivroId == livroId &&
                        e.DataDevolucao == null);

                    if (usuarioPossuiEmprestimoAtivo)
                        throw new InvalidOperationException(Messages.ErroUsuarioComEmprestimoAtivo);

                    bool usuarioPossuiReservaAtiva = _unitOfWork.Reservas.Any(r =>
                        r.UsuarioId == usuarioId &&
                        r.LivroId == livroId &&
                        (r.Status == StatusReserva.Pendente || r.Status == StatusReserva.DisponivelParaRetirada));

                    if (usuarioPossuiReservaAtiva)
                        throw new InvalidOperationException("Este usuário já possui uma reserva ativa para este livro.");

                    var possuiExemplarAtivoNoAcervo = _unitOfWork.Exemplares.Any(e =>
                        e.LivroId == livroId &&
                        e.Status != StatusExemplar.Inativo);

                    if (!possuiExemplarAtivoNoAcervo)
                        throw new InvalidOperationException("Esta obra não possui exemplares ativos disponíveis para reserva.");

                    var reserva = new Reserva(livroId, usuarioId, agoraUtc);

                    var existeFilaAnterior = _unitOfWork.Reservas.Any(r =>
                        r.LivroId == livroId &&
                        r.Status == StatusReserva.Pendente);

                    if (!existeFilaAnterior)
                    {
                        var exemplarDisponivel = _unitOfWork.Exemplares
                            .Query()
                            .Where(e => e.LivroId == livroId && e.Status == StatusExemplar.Disponivel)
                            .OrderBy(e => e.Id)
                            .FirstOrDefault();

                        if (exemplarDisponivel is not null)
                        {
                            reserva.DisponibilizarParaRetirada(
                                exemplarDisponivel,
                                TimeSpan.FromHours(_policies.PrazoRetiradaReservaHoras),
                                agoraUtc);

                            _unitOfWork.Exemplares.Update(exemplarDisponivel);
                        }
                    }

                    _unitOfWork.Reservas.Add(reserva);
                    _unitOfWork.SaveChanges();

                    SincronizarDisponibilidadeLivro(livro);
                    _unitOfWork.SaveChanges();

                    _cacheVersionService?.Invalidate();
                    _auditService?.Record("Reserva.Criar", nameof(Reserva), reserva.Id.ToString(), "Success", $"Livro={livroId};Usuario={usuarioId};Status={reserva.Status}");

                    return reserva;
                });
            }
            catch (DbUpdateConcurrencyException ex)
            {
                throw new InvalidOperationException("Não foi possível concluir a reserva devido a uma alteração concorrente. Tente novamente.", ex);
            }
            catch (DbUpdateException ex) when (IsDuplicateReservationViolation(ex))
            {
                throw new InvalidOperationException("Este usuário já possui uma reserva ativa para este livro.", ex);
            }
        }

        public void Cancelar(int reservaId, int? usuarioIdSolicitante, bool isAdmin)
        {
            _unitOfWork.ExecuteInTransaction(() =>
            {
                var reserva = _unitOfWork.Reservas
                    .Query()
                    .Include(r => r.Exemplar)
                    .FirstOrDefault(r => r.Id == reservaId)
                    ?? throw new InvalidOperationException("Reserva não encontrada.");

                if (!isAdmin && (!usuarioIdSolicitante.HasValue || reserva.UsuarioId != usuarioIdSolicitante.Value))
                    throw new UnauthorizedAccessException("Você não possui permissão para cancelar esta reserva.");

                var agoraUtc = DateTime.UtcNow;
                var exemplarLiberado = reserva.Exemplar;

                reserva.Cancelar(agoraUtc);
                _unitOfWork.Reservas.Update(reserva);

                if (exemplarLiberado is not null)
                {
                    exemplarLiberado.MarcarComoDisponivel();
                    AlocarExemplarParaProximaReservaOuDisponibilizar(reserva.LivroId, exemplarLiberado, agoraUtc);
                }

                _unitOfWork.SaveChanges();

                var livro = _unitOfWork.Livros.GetById(reserva.LivroId);
                if (livro is not null)
                {
                    SincronizarDisponibilidadeLivro(livro);
                    _unitOfWork.SaveChanges();
                }

                _cacheVersionService?.Invalidate();
                _auditService?.Record("Reserva.Cancelar", nameof(Reserva), reservaId.ToString(), "Success");
            });
        }

        public Emprestimo Atender(int reservaId, DateTime? dataPrevistaDevolucao = null)
        {
            return _unitOfWork.ExecuteInTransaction(() =>
            {
                var reserva = _unitOfWork.Reservas
                    .Query()
                    .Include(r => r.Livro)
                    .Include(r => r.Usuario)
                    .Include(r => r.Exemplar)
                    .FirstOrDefault(r => r.Id == reservaId)
                    ?? throw new InvalidOperationException("Reserva não encontrada.");

                var agoraUtc = DateTime.UtcNow;
                ProcessarExpiracoesInterno(reserva.LivroId, agoraUtc);

                if (reserva.Status != StatusReserva.DisponivelParaRetirada || reserva.Exemplar is null)
                    throw new InvalidOperationException("Somente reservas disponíveis para retirada podem ser convertidas em empréstimo.");

                bool usuarioPossuiAtraso = _unitOfWork.Emprestimos.Any(e =>
                    e.UsuarioId == reserva.UsuarioId &&
                    e.DataDevolucao == null &&
                    e.DataPrevistaDevolucao.Date < DateTime.Today);

                if (usuarioPossuiAtraso)
                    throw new InvalidOperationException(Messages.ErroUsuarioPossuiEmprestimoAtrasado);

                var dataPrevista = dataPrevistaDevolucao ?? DateTime.Today.AddDays(_policies.PrazoEmprestimoPadraoDias);

                reserva.MarcarComoAtendida(agoraUtc);
                var emprestimo = new Emprestimo(
                    reserva.Exemplar,
                    reserva.Usuario,
                    dataPrevista,
                    permitirAPartirDeReservado: true);

                _unitOfWork.Reservas.Update(reserva);
                _unitOfWork.Exemplares.Update(reserva.Exemplar);
                _unitOfWork.Emprestimos.Add(emprestimo);
                _unitOfWork.SaveChanges();

                SincronizarDisponibilidadeLivro(reserva.Livro);
                _unitOfWork.SaveChanges();

                _cacheVersionService?.Invalidate();
                _auditService?.Record("Reserva.Atender", nameof(Reserva), reservaId.ToString(), "Success", $"Emprestimo={emprestimo.Id}");

                return emprestimo;
            });
        }

        public int ProcessarExpiracoes(int? livroId = null)
        {
            return _unitOfWork.ExecuteInTransaction(() =>
                ProcessarExpiracoesInterno(livroId, DateTime.UtcNow));
        }

        private int ProcessarExpiracoesInterno(int? livroId, DateTime agoraUtc)
        {
            var query = _unitOfWork.Reservas
                .Query()
                .Include(r => r.Exemplar)
                .Where(r =>
                    r.Status == StatusReserva.DisponivelParaRetirada &&
                    r.DataExpiracaoRetiradaUtc != null &&
                    r.DataExpiracaoRetiradaUtc <= agoraUtc);

            if (livroId.HasValue)
                query = query.Where(r => r.LivroId == livroId.Value);

            var expiradas = query
                .OrderBy(r => r.DataCriacaoUtc)
                .ThenBy(r => r.Id)
                .ToList();

            if (expiradas.Count == 0)
                return 0;

            var livrosAfetados = new HashSet<int>();

            foreach (var reserva in expiradas)
            {
                var exemplarLiberado = reserva.Exemplar;
                reserva.Expirar(agoraUtc);
                _unitOfWork.Reservas.Update(reserva);
                livrosAfetados.Add(reserva.LivroId);

                if (exemplarLiberado is not null)
                {
                    exemplarLiberado.MarcarComoDisponivel();
                    AlocarExemplarParaProximaReservaOuDisponibilizar(reserva.LivroId, exemplarLiberado, agoraUtc);
                }
            }

            _unitOfWork.SaveChanges();

            foreach (var idLivro in livrosAfetados)
            {
                var livro = _unitOfWork.Livros.GetById(idLivro);
                if (livro is not null)
                    SincronizarDisponibilidadeLivro(livro);
            }

            _unitOfWork.SaveChanges();
            _cacheVersionService?.Invalidate();

            return expiradas.Count;
        }

        private void AlocarExemplarParaProximaReservaOuDisponibilizar(
            int livroId,
            Exemplar exemplar,
            DateTime agoraUtc)
        {
            var proxima = _unitOfWork.Reservas
                .Query()
                .Where(r => r.LivroId == livroId && r.Status == StatusReserva.Pendente)
                .OrderBy(r => r.DataCriacaoUtc)
                .ThenBy(r => r.Id)
                .FirstOrDefault();

            if (proxima is not null)
            {
                proxima.DisponibilizarParaRetirada(
                    exemplar,
                    TimeSpan.FromHours(_policies.PrazoRetiradaReservaHoras),
                    agoraUtc);
                _unitOfWork.Reservas.Update(proxima);
            }

            _unitOfWork.Exemplares.Update(exemplar);
        }

        private void SincronizarDisponibilidadeLivro(Livro livro)
        {
            var possuiDisponivel = _unitOfWork.Exemplares.Any(e =>
                e.LivroId == livro.Id && e.Status == StatusExemplar.Disponivel);

            livro.SincronizarDisponibilidade(possuiDisponivel);
            _unitOfWork.Livros.Update(livro);
        }

        private static bool IsDuplicateReservationViolation(DbUpdateException ex)
        {
            var msg = ex.InnerException?.Message ?? ex.Message;
            return msg.Contains("UX_Reservas_Livro_Usuario_Ativa", StringComparison.OrdinalIgnoreCase) ||
                   msg.Contains("UNIQUE constraint failed: Reservas", StringComparison.OrdinalIgnoreCase) ||
                   msg.Contains("duplicate key", StringComparison.OrdinalIgnoreCase);
        }
    }
}
