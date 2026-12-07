using Biblioteca.Domain.Entities;
using Biblioteca.Domain.Enums;
using Biblioteca.Web.Configuration;
using Biblioteca.Web.Constants;
using Biblioteca.Web.Data.UnitOfWork;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Biblioteca.Web.Services
{
    public class EmprestimoAppService : IEmprestimoAppService
    {
        private readonly IUnitOfWork _unitOfWork;
        private readonly BibliotecaPoliciesOptions _policies;
        private readonly ICatalogoCacheVersionService? _cacheVersionService;
        private readonly IAuditService? _auditService;

        public EmprestimoAppService(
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

        public Emprestimo Realizar(int livroId, int usuarioId, DateTime dataPrevistaDevolucao)
        {
            try
            {
                return _unitOfWork.ExecuteInTransaction(() =>
                {
                    var livro = _unitOfWork.Livros.GetById(livroId);
                    var usuario = _unitOfWork.Usuarios.GetById(usuarioId);

                    if (livro is null)
                        throw new InvalidOperationException(Messages.ErroLivroNaoEncontrado);

                    if (usuario is null)
                        throw new InvalidOperationException(Messages.ErroUsuarioNaoEncontrado);

                    ReconciliarExpiracoesInterno(livroId, DateTime.UtcNow);

                    var exemplaresDoLivro = _unitOfWork.Exemplares
                        .Query()
                        .Where(e => e.LivroId == livroId)
                        .OrderBy(e => e.Id)
                        .ToList();

                    // Fluxo legado (testes unitarios que inserem Livro sem Exemplar)
                    if (exemplaresDoLivro.Count == 0)
                    {
                        if (!livro.Disponivel)
                            throw new InvalidOperationException(Messages.ErroLivroNaoDisponivel);

                        ValidarRegrasLeitorParaEmprestimo(livroId, usuarioId);

                        bool livroPossuiEmprestimoAtivo = _unitOfWork.Emprestimos.Any(e =>
                            e.LivroId == livroId &&
                            e.DataDevolucao == null);

                        if (livroPossuiEmprestimoAtivo)
                            throw new InvalidOperationException(Messages.ErroLivroNaoDisponivel);

                        var emprestimoLegado = new Emprestimo(livro, usuario, dataPrevistaDevolucao);
                        _unitOfWork.Livros.Update(livro);
                        _unitOfWork.Emprestimos.Add(emprestimoLegado);
                        _unitOfWork.SaveChanges();

                        _cacheVersionService?.Invalidate();
                        _auditService?.Record("Emprestimo.Realizar", nameof(Emprestimo), emprestimoLegado.Id.ToString(), "Success", $"Livro={livroId};Usuario={usuarioId}");
                        return emprestimoLegado;
                    }

                    // Fluxo v4 por exemplar
                    ValidarRegrasLeitorParaEmprestimo(livroId, usuarioId);

                    var exemplarDisponivel = exemplaresDoLivro
                        .FirstOrDefault(e => e.Status == StatusExemplar.Disponivel);

                    if (exemplarDisponivel is null)
                        throw new InvalidOperationException(Messages.ErroLivroNaoDisponivel);

                    var reservasPendentes = _unitOfWork.Reservas.Any(r =>
                        r.LivroId == livroId &&
                        r.Status == StatusReserva.Pendente &&
                        r.UsuarioId != usuarioId);

                    if (reservasPendentes)
                        throw new InvalidOperationException("Existem reservas pendentes na fila para este livro.");

                    return ConcluirEmprestimoPorExemplar(livro, exemplarDisponivel, usuario, dataPrevistaDevolucao, permitirAPartirDeReservado: false);
                });
            }
            catch (DbUpdateConcurrencyException ex)
            {
                throw new InvalidOperationException(Messages.ErroLivroNaoDisponivel, ex);
            }
            catch (DbUpdateException ex) when (IsActiveLoanUniqueViolation(ex))
            {
                throw new InvalidOperationException(Messages.ErroLivroNaoDisponivel, ex);
            }
        }

        public Emprestimo RealizarPorExemplar(int exemplarId, int usuarioId, DateTime dataPrevistaDevolucao)
        {
            try
            {
                return _unitOfWork.ExecuteInTransaction(() =>
                {
                    var exemplar = _unitOfWork.Exemplares
                        .Query()
                        .Include(e => e.Livro)
                        .FirstOrDefault(e => e.Id == exemplarId)
                        ?? throw new InvalidOperationException("Exemplar não encontrado.");

                    var usuario = _unitOfWork.Usuarios.GetById(usuarioId)
                        ?? throw new InvalidOperationException(Messages.ErroUsuarioNaoEncontrado);

                    ReconciliarExpiracoesInterno(exemplar.LivroId, DateTime.UtcNow);

                    if (exemplar.Status != StatusExemplar.Disponivel)
                        throw new InvalidOperationException(Messages.ErroLivroNaoDisponivel);

                    ValidarRegrasLeitorParaEmprestimo(exemplar.LivroId, usuarioId);

                    var reservasPendentes = _unitOfWork.Reservas.Any(r =>
                        r.LivroId == exemplar.LivroId &&
                        r.Status == StatusReserva.Pendente &&
                        r.UsuarioId != usuarioId);

                    if (reservasPendentes)
                        throw new InvalidOperationException("Existem reservas pendentes na fila para este livro.");

                    return ConcluirEmprestimoPorExemplar(exemplar.Livro, exemplar, usuario, dataPrevistaDevolucao, permitirAPartirDeReservado: false);
                });
            }
            catch (DbUpdateConcurrencyException ex)
            {
                throw new InvalidOperationException(Messages.ErroLivroNaoDisponivel, ex);
            }
            catch (DbUpdateException ex) when (IsActiveLoanUniqueViolation(ex))
            {
                throw new InvalidOperationException(Messages.ErroLivroNaoDisponivel, ex);
            }
        }

        public void Devolver(int emprestimoId)
        {
            try
            {
                _unitOfWork.ExecuteInTransaction(() =>
                {
                    var emprestimo = _unitOfWork.Emprestimos
                        .Query()
                        .Include(e => e.Livro)
                        .Include(e => e.Exemplar)
                        .Include(e => e.Usuario)
                        .FirstOrDefault(e => e.Id == emprestimoId);

                    if (emprestimo is null)
                        throw new InvalidOperationException(Messages.ErroEmprestimoNaoEncontrado);

                    if (emprestimo.DataDevolucao is not null)
                        throw new InvalidOperationException("Este empréstimo já foi devolvido.");

                    if (emprestimo.Exemplar is null)
                    {
                        emprestimo.Devolver();
                        _unitOfWork.Livros.Update(emprestimo.Livro);
                        _unitOfWork.Emprestimos.Update(emprestimo);
                        _unitOfWork.SaveChanges();
                        _cacheVersionService?.Invalidate();
                        _auditService?.Record("Emprestimo.Devolver", nameof(Emprestimo), emprestimoId.ToString(), "Success");
                        return;
                    }

                    var agoraUtc = DateTime.UtcNow;
                    ReconciliarExpiracoesInterno(emprestimo.LivroId, agoraUtc);

                    var proximaReserva = _unitOfWork.Reservas
                        .Query()
                        .Where(r => r.LivroId == emprestimo.LivroId && r.Status == StatusReserva.Pendente)
                        .OrderBy(r => r.DataCriacaoUtc)
                        .ThenBy(r => r.Id)
                        .FirstOrDefault();

                    if (proximaReserva is not null)
                    {
                        emprestimo.DevolverPorExemplar(reservarParaProximaFila: true);
                        proximaReserva.DisponibilizarParaRetirada(
                            emprestimo.Exemplar,
                            TimeSpan.FromHours(_policies.PrazoRetiradaReservaHoras),
                            agoraUtc);

                        _unitOfWork.Reservas.Update(proximaReserva);
                    }
                    else
                    {
                        emprestimo.DevolverPorExemplar(reservarParaProximaFila: false);
                    }

                    _unitOfWork.Exemplares.Update(emprestimo.Exemplar);
                    _unitOfWork.Emprestimos.Update(emprestimo);
                    _unitOfWork.SaveChanges();

                    SincronizarDisponibilidadeLivro(emprestimo.Livro);
                    _unitOfWork.SaveChanges();

                    _cacheVersionService?.Invalidate();
                    _auditService?.Record("Emprestimo.Devolver", nameof(Emprestimo), emprestimoId.ToString(), "Success");
                });
            }
            catch (DbUpdateConcurrencyException ex)
            {
                throw new InvalidOperationException("Este empréstimo já foi devolvido.", ex);
            }
        }

        public RenovacaoEmprestimo Renovar(
            int emprestimoId,
            string realizadoPor,
            bool isAdmin,
            int? usuarioIdAutenticado = null)
        {
            return _unitOfWork.ExecuteInTransaction(() =>
            {
                var emprestimo = _unitOfWork.Emprestimos
                    .Query()
                    .Include(e => e.Livro)
                    .Include(e => e.Exemplar)
                    .FirstOrDefault(e => e.Id == emprestimoId)
                    ?? throw new InvalidOperationException(Messages.ErroEmprestimoNaoEncontrado);

                if (!isAdmin && (!usuarioIdAutenticado.HasValue || emprestimo.UsuarioId != usuarioIdAutenticado.Value))
                    throw new UnauthorizedAccessException("Você não possui permissão para renovar este empréstimo.");

                ReconciliarExpiracoesInterno(emprestimo.LivroId, DateTime.UtcNow);

                var existeReservaPendente = _unitOfWork.Reservas.Any(r =>
                    r.LivroId == emprestimo.LivroId &&
                    r.Status == StatusReserva.Pendente);

                var existeOutroExemplarDisponivel = _unitOfWork.Exemplares.Any(e =>
                    e.LivroId == emprestimo.LivroId &&
                    e.Status == StatusExemplar.Disponivel);

                if (existeReservaPendente && !existeOutroExemplarDisponivel)
                    throw new InvalidOperationException("Não é possível renovar este empréstimo pois há reserva pendente para a obra.");

                var registro = emprestimo.Renovar(
                    _policies.DiasExtensaoRenovacao,
                    _policies.MaximoRenovacoes,
                    realizadoPor,
                    _policies.PermitirRenovacaoEmAtraso);

                _unitOfWork.Emprestimos.Update(emprestimo);
                _unitOfWork.RenovacoesEmprestimo.Add(registro);
                _unitOfWork.SaveChanges();

                _auditService?.Record(
                    "Emprestimo.Renovar",
                    nameof(Emprestimo),
                    emprestimoId.ToString(),
                    "Success",
                    $"NovaData={registro.NovaDataPrevista:yyyy-MM-dd};Renovacao={emprestimo.QuantidadeRenovacoes}");

                return registro;
            });
        }

        private Emprestimo ConcluirEmprestimoPorExemplar(
            Livro livro,
            Exemplar exemplar,
            Usuario usuario,
            DateTime dataPrevistaDevolucao,
            bool permitirAPartirDeReservado)
        {
            var emprestimo = new Emprestimo(exemplar, usuario, dataPrevistaDevolucao, permitirAPartirDeReservado);

            _unitOfWork.Exemplares.Update(exemplar);
            _unitOfWork.Emprestimos.Add(emprestimo);
            _unitOfWork.SaveChanges();

            SincronizarDisponibilidadeLivro(livro);
            _unitOfWork.SaveChanges();

            _cacheVersionService?.Invalidate();
            _auditService?.Record(
                "Emprestimo.Realizar",
                nameof(Emprestimo),
                emprestimo.Id.ToString(),
                "Success",
                $"Livro={livro.Id};Exemplar={exemplar.CodigoPatrimonial};Usuario={usuario.Id}");

            return emprestimo;
        }

        private void ValidarRegrasLeitorParaEmprestimo(int livroId, int usuarioId)
        {
            bool usuarioPossuiEmprestimoAtrasado = _unitOfWork.Emprestimos.Any(e =>
                e.UsuarioId == usuarioId &&
                e.DataDevolucao == null &&
                e.DataPrevistaDevolucao.Date < DateTime.Today);

            if (usuarioPossuiEmprestimoAtrasado)
                throw new InvalidOperationException(Messages.ErroUsuarioPossuiEmprestimoAtrasado);

            bool usuarioPossuiEmprestimoAtivoDoMesmoLivro = _unitOfWork.Emprestimos.Any(e =>
                e.UsuarioId == usuarioId &&
                e.LivroId == livroId &&
                e.DataDevolucao == null);

            if (usuarioPossuiEmprestimoAtivoDoMesmoLivro)
                throw new InvalidOperationException(Messages.ErroUsuarioComEmprestimoAtivo);
        }

        private void ReconciliarExpiracoesInterno(int livroId, DateTime agoraUtc)
        {
            var expiradas = _unitOfWork.Reservas
                .Query()
                .Include(r => r.Exemplar)
                .Where(r =>
                    r.LivroId == livroId &&
                    r.Status == StatusReserva.DisponivelParaRetirada &&
                    r.DataExpiracaoRetiradaUtc != null &&
                    r.DataExpiracaoRetiradaUtc <= agoraUtc)
                .OrderBy(r => r.DataCriacaoUtc)
                .ThenBy(r => r.Id)
                .ToList();

            if (expiradas.Count == 0)
                return;

            foreach (var reserva in expiradas)
            {
                var exemplarLiberado = reserva.Exemplar;
                reserva.Expirar(agoraUtc);
                _unitOfWork.Reservas.Update(reserva);

                if (exemplarLiberado is not null)
                {
                    exemplarLiberado.MarcarComoDisponivel();

                    var proxima = _unitOfWork.Reservas
                        .Query()
                        .Where(r => r.LivroId == livroId && r.Status == StatusReserva.Pendente)
                        .OrderBy(r => r.DataCriacaoUtc)
                        .ThenBy(r => r.Id)
                        .FirstOrDefault();

                    if (proxima is not null)
                    {
                        proxima.DisponibilizarParaRetirada(
                            exemplarLiberado,
                            TimeSpan.FromHours(_policies.PrazoRetiradaReservaHoras),
                            agoraUtc);
                        _unitOfWork.Reservas.Update(proxima);
                    }

                    _unitOfWork.Exemplares.Update(exemplarLiberado);
                }
            }

            _unitOfWork.SaveChanges();

            var livro = _unitOfWork.Livros.GetById(livroId);
            if (livro is not null)
            {
                SincronizarDisponibilidadeLivro(livro);
                _unitOfWork.SaveChanges();
            }
        }

        private void SincronizarDisponibilidadeLivro(Livro livro)
        {
            var possuiDisponivel = _unitOfWork.Exemplares.Any(e =>
                e.LivroId == livro.Id && e.Status == StatusExemplar.Disponivel);

            livro.SincronizarDisponibilidade(possuiDisponivel);
            _unitOfWork.Livros.Update(livro);
        }

        private static bool IsActiveLoanUniqueViolation(DbUpdateException ex)
        {
            var message = ex.InnerException?.Message ?? ex.Message;

            return message.Contains("UX_Emprestimos_LivroId_Ativo", StringComparison.OrdinalIgnoreCase) ||
                   message.Contains("UX_Emprestimos_ExemplarId_Ativo", StringComparison.OrdinalIgnoreCase) ||
                   message.Contains("UNIQUE constraint failed: Emprestimos", StringComparison.OrdinalIgnoreCase) ||
                   message.Contains("duplicate key", StringComparison.OrdinalIgnoreCase);
        }
    }
}
