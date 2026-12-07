using Biblioteca.Domain.Enums;
using Biblioteca.Web.Data;
using Biblioteca.Web.Dtos.Analytics;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Biblioteca.Web.Controllers.Api;

[ApiController]
[Route("api/v1/dashboard")]
[Authorize(Roles = "Administrador")]
public sealed class DashboardApiController : ControllerBase
{
    private readonly BibliotecaDbContext _context;

    public DashboardApiController(BibliotecaDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    [ProducesResponseType(typeof(DashboardApiResponseDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<DashboardApiResponseDto>> GetDashboardAsync(
        [FromQuery] int diasProximosVencimentos = 7,
        CancellationToken cancellationToken = default)
    {
        var hoje = DateTime.Today;
        var janelaVencimento = Math.Clamp(diasProximosVencimentos, 1, 60);
        var limiteVencimento = hoje.AddDays(janelaVencimento);

        var totalObras = await _context.Livros.CountAsync(cancellationToken);
        var totalExemplares = await _context.Exemplares.CountAsync(cancellationToken);
        var exemplaresDisponiveis = await _context.Exemplares.CountAsync(e => e.Status == StatusExemplar.Disponivel, cancellationToken);
        var exemplaresEmprestados = await _context.Exemplares.CountAsync(e => e.Status == StatusExemplar.Emprestado, cancellationToken);
        var exemplaresReservados = await _context.Exemplares.CountAsync(e => e.Status == StatusExemplar.Reservado, cancellationToken);
        var exemplaresEmManutencao = await _context.Exemplares.CountAsync(e => e.Status == StatusExemplar.EmManutencao, cancellationToken);

        var totalLeitoresCadastrados = await _context.Usuarios.CountAsync(cancellationToken);
        var leitoresComAcessoAtivo = await _context.LeitorAccounts.CountAsync(a => a.IsActive, cancellationToken);

        var emprestimosAtivos = await _context.Emprestimos.CountAsync(e => e.DataDevolucao == null && e.DataPrevistaDevolucao >= hoje, cancellationToken);
        var emprestimosAtrasados = await _context.Emprestimos.CountAsync(e => e.DataDevolucao == null && e.DataPrevistaDevolucao < hoje, cancellationToken);
        var emprestimosDevolvidos = await _context.Emprestimos.CountAsync(e => e.DataDevolucao != null, cancellationToken);

        var reservasPendentes = await _context.Reservas.CountAsync(r => r.Status == StatusReserva.Pendente, cancellationToken);
        var reservasDisponiveis = await _context.Reservas.CountAsync(r => r.Status == StatusReserva.DisponivelParaRetirada, cancellationToken);

        var movimentacoesRecentes = await _context.Emprestimos
            .AsNoTracking()
            .OrderByDescending(e => e.DataEmprestimo)
            .ThenByDescending(e => e.Id)
            .Take(10)
            .Select(e => new MovimentacaoRecenteDto
            {
                EmprestimoId = e.Id,
                TituloLivro = e.Livro.Titulo,
                CodigoPatrimonial = e.Exemplar != null ? e.Exemplar.CodigoPatrimonial : null,
                NomeUsuario = e.Usuario.Nome,
                DataEmprestimo = e.DataEmprestimo,
                DataPrevistaDevolucao = e.DataPrevistaDevolucao,
                DataDevolucao = e.DataDevolucao,
                Status = e.DataDevolucao != null
                    ? (e.DataDevolucao.Value.Date > e.DataPrevistaDevolucao.Date ? StatusEmprestimo.DevolvidoComAtraso : StatusEmprestimo.Devolvido)
                    : (hoje > e.DataPrevistaDevolucao.Date ? StatusEmprestimo.Atrasado : StatusEmprestimo.Ativo)
            })
            .ToListAsync(cancellationToken);

        var proximosVencimentos = await _context.Emprestimos
            .AsNoTracking()
            .Where(e => e.DataDevolucao == null && e.DataPrevistaDevolucao >= hoje && e.DataPrevistaDevolucao <= limiteVencimento)
            .OrderBy(e => e.DataPrevistaDevolucao)
            .Take(10)
            .Select(e => new VencimentoProximoDto
            {
                EmprestimoId = e.Id,
                TituloLivro = e.Livro.Titulo,
                NomeUsuario = e.Usuario.Nome,
                DataPrevistaDevolucao = e.DataPrevistaDevolucao,
                DiasRestantes = (int)(e.DataPrevistaDevolucao - hoje).TotalDays
            })
            .ToListAsync(cancellationToken);

        return Ok(new DashboardApiResponseDto
        {
            TotalObras = totalObras,
            TotalExemplares = totalExemplares,
            ExemplaresDisponiveis = exemplaresDisponiveis,
            ExemplaresEmprestados = exemplaresEmprestados,
            ExemplaresReservados = exemplaresReservados,
            ExemplaresEmManutencao = exemplaresEmManutencao,
            TotalLeitoresCadastrados = totalLeitoresCadastrados,
            LeitoresComAcessoAtivo = leitoresComAcessoAtivo,
            EmprestimosAtivos = emprestimosAtivos,
            EmprestimosAtrasados = emprestimosAtrasados,
            EmprestimosDevolvidos = emprestimosDevolvidos,
            ReservasPendentes = reservasPendentes,
            ReservasDisponiveisRetirada = reservasDisponiveis,
            MovimentacoesRecentes = movimentacoesRecentes,
            ProximosVencimentos = proximosVencimentos
        });
    }
}
