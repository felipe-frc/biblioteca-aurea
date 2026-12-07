using Biblioteca.Domain.Enums;
using Biblioteca.Web.Data;
using Biblioteca.Web.Dtos.Analytics;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Biblioteca.Web.Controllers.Api;

[ApiController]
[Route("api/v1/relatorios")]
[Authorize(Roles = "Administrador")]
public sealed class RelatoriosApiController : ControllerBase
{
    private readonly BibliotecaDbContext _context;

    public RelatoriosApiController(BibliotecaDbContext context)
    {
        _context = context;
    }

    [HttpGet("emprestimos")]
    [ProducesResponseType(typeof(RelatorioPeriodoDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<RelatorioPeriodoDto>> GetEmprestimosPorPeriodoAsync(
        [FromQuery] DateTime? inicio = null,
        [FromQuery] DateTime? fim = null,
        CancellationToken cancellationToken = default)
    {
        var (dataInicio, dataFim) = NormalizarPeriodo(inicio, fim);
        var hoje = DateTime.Today;

        var itens = await _context.Emprestimos
            .AsNoTracking()
            .Where(e => e.DataEmprestimo >= dataInicio && e.DataEmprestimo < dataFim.AddDays(1))
            .OrderByDescending(e => e.DataEmprestimo)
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

        return Ok(new RelatorioPeriodoDto { Inicio = dataInicio, Fim = dataFim, Total = itens.Count, Itens = itens });
    }

    [HttpGet("devolucoes")]
    [ProducesResponseType(typeof(RelatorioPeriodoDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<RelatorioPeriodoDto>> GetDevolucoesPorPeriodoAsync(
        [FromQuery] DateTime? inicio = null,
        [FromQuery] DateTime? fim = null,
        CancellationToken cancellationToken = default)
    {
        var (dataInicio, dataFim) = NormalizarPeriodo(inicio, fim);

        var itens = await _context.Emprestimos
            .AsNoTracking()
            .Where(e => e.DataDevolucao != null && e.DataDevolucao >= dataInicio && e.DataDevolucao < dataFim.AddDays(1))
            .OrderByDescending(e => e.DataDevolucao)
            .Select(e => new MovimentacaoRecenteDto
            {
                EmprestimoId = e.Id,
                TituloLivro = e.Livro.Titulo,
                CodigoPatrimonial = e.Exemplar != null ? e.Exemplar.CodigoPatrimonial : null,
                NomeUsuario = e.Usuario.Nome,
                DataEmprestimo = e.DataEmprestimo,
                DataPrevistaDevolucao = e.DataPrevistaDevolucao,
                DataDevolucao = e.DataDevolucao,
                Status = e.DataDevolucao!.Value.Date > e.DataPrevistaDevolucao.Date ? StatusEmprestimo.DevolvidoComAtraso : StatusEmprestimo.Devolvido
            })
            .ToListAsync(cancellationToken);

        return Ok(new RelatorioPeriodoDto { Inicio = dataInicio, Fim = dataFim, Total = itens.Count, Itens = itens });
    }

    [HttpGet("obras-mais-emprestadas")]
    [ProducesResponseType(typeof(IReadOnlyList<ObraMaisEmprestadaDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<ObraMaisEmprestadaDto>>> GetObrasMaisEmprestadasAsync(
        [FromQuery] int limite = 10,
        CancellationToken cancellationToken = default)
    {
        var top = Math.Clamp(limite, 1, 50);

        var ranking = await _context.Emprestimos
            .AsNoTracking()
            .GroupBy(e => new { e.LivroId, e.Livro.Titulo, e.Livro.Autor })
            .Select(g => new ObraMaisEmprestadaDto
            {
                LivroId = g.Key.LivroId,
                Titulo = g.Key.Titulo,
                Autor = g.Key.Autor,
                TotalEmprestimos = g.Count()
            })
            .OrderByDescending(x => x.TotalEmprestimos)
            .ThenBy(x => x.Titulo)
            .Take(top)
            .ToListAsync(cancellationToken);

        return Ok(ranking);
    }

    [HttpGet("acervo-categorias")]
    [ProducesResponseType(typeof(IReadOnlyList<AcervoPorCategoriaDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<AcervoPorCategoriaDto>>> GetAcervoPorCategoriaAsync(
        CancellationToken cancellationToken = default)
    {
        var distribuicao = await _context.Categorias
            .AsNoTracking()
            .OrderBy(c => c.Nome)
            .Select(c => new AcervoPorCategoriaDto
            {
                CategoriaId = c.Id,
                NomeCategoria = c.Nome,
                TotalObras = c.LivroCategorias.Count
            })
            .ToListAsync(cancellationToken);

        return Ok(distribuicao);
    }

    [HttpGet("disponibilidade")]
    [ProducesResponseType(typeof(DisponibilidadeAcervoDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<DisponibilidadeAcervoDto>> GetDisponibilidadeAcervoAsync(
        CancellationToken cancellationToken = default)
    {
        return Ok(new DisponibilidadeAcervoDto
        {
            TotalObras = await _context.Livros.CountAsync(cancellationToken),
            ObrasComExemplarDisponivel = await _context.Livros.CountAsync(l => l.Disponivel, cancellationToken),
            TotalExemplares = await _context.Exemplares.CountAsync(cancellationToken),
            Disponiveis = await _context.Exemplares.CountAsync(e => e.Status == StatusExemplar.Disponivel, cancellationToken),
            Emprestados = await _context.Exemplares.CountAsync(e => e.Status == StatusExemplar.Emprestado, cancellationToken),
            Reservados = await _context.Exemplares.CountAsync(e => e.Status == StatusExemplar.Reservado, cancellationToken),
            EmManutencao = await _context.Exemplares.CountAsync(e => e.Status == StatusExemplar.EmManutencao, cancellationToken),
            Inativos = await _context.Exemplares.CountAsync(e => e.Status == StatusExemplar.Inativo, cancellationToken)
        });
    }

    [HttpGet("reservas")]
    [ProducesResponseType(typeof(RelatorioReservasDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<RelatorioReservasDto>> GetRelatorioReservasAsync(
        CancellationToken cancellationToken = default)
    {
        return Ok(new RelatorioReservasDto
        {
            Total = await _context.Reservas.CountAsync(cancellationToken),
            Pendentes = await _context.Reservas.CountAsync(r => r.Status == StatusReserva.Pendente, cancellationToken),
            DisponiveisParaRetirada = await _context.Reservas.CountAsync(r => r.Status == StatusReserva.DisponivelParaRetirada, cancellationToken),
            Atendidas = await _context.Reservas.CountAsync(r => r.Status == StatusReserva.Atendida, cancellationToken),
            Canceladas = await _context.Reservas.CountAsync(r => r.Status == StatusReserva.Cancelada, cancellationToken),
            Expiradas = await _context.Reservas.CountAsync(r => r.Status == StatusReserva.Expirada, cancellationToken)
        });
    }

    [HttpGet("atrasos")]
    [ProducesResponseType(typeof(IReadOnlyList<MovimentacaoRecenteDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<MovimentacaoRecenteDto>>> GetAtrasosAsync(
        CancellationToken cancellationToken = default)
    {
        var hoje = DateTime.Today;
        var atrasados = await _context.Emprestimos
            .AsNoTracking()
            .Where(e => e.DataDevolucao == null && e.DataPrevistaDevolucao < hoje)
            .OrderBy(e => e.DataPrevistaDevolucao)
            .Select(e => new MovimentacaoRecenteDto
            {
                EmprestimoId = e.Id,
                TituloLivro = e.Livro.Titulo,
                CodigoPatrimonial = e.Exemplar != null ? e.Exemplar.CodigoPatrimonial : null,
                NomeUsuario = e.Usuario.Nome,
                DataEmprestimo = e.DataEmprestimo,
                DataPrevistaDevolucao = e.DataPrevistaDevolucao,
                Status = StatusEmprestimo.Atrasado
            })
            .ToListAsync(cancellationToken);

        return Ok(atrasados);
    }

    [HttpGet("utilizacao")]
    [ProducesResponseType(typeof(IndicadoresUtilizacaoDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<IndicadoresUtilizacaoDto>> GetIndicadoresUtilizacaoAsync(
        [FromQuery] DateTime? inicio = null,
        [FromQuery] DateTime? fim = null,
        CancellationToken cancellationToken = default)
    {
        var (dataInicio, dataFim) = NormalizarPeriodo(inicio, fim);
        var fimExclusivo = dataFim.AddDays(1);

        var totalAtivosAcervo = await _context.Exemplares.CountAsync(e => e.Status != StatusExemplar.Inativo, cancellationToken);
        var ocupados = await _context.Exemplares.CountAsync(e => e.Status == StatusExemplar.Emprestado || e.Status == StatusExemplar.Reservado, cancellationToken);

        return Ok(new IndicadoresUtilizacaoDto
        {
            Inicio = dataInicio,
            Fim = dataFim,
            EmprestimosNoPeriodo = await _context.Emprestimos.CountAsync(e => e.DataEmprestimo >= dataInicio && e.DataEmprestimo < fimExclusivo, cancellationToken),
            DevolucoesNoPeriodo = await _context.Emprestimos.CountAsync(e => e.DataDevolucao != null && e.DataDevolucao >= dataInicio && e.DataDevolucao < fimExclusivo, cancellationToken),
            RenovacoesNoPeriodo = await _context.RenovacoesEmprestimo.CountAsync(r => r.DataRenovacaoUtc >= dataInicio && r.DataRenovacaoUtc < fimExclusivo, cancellationToken),
            ReservasNoPeriodo = await _context.Reservas.CountAsync(r => r.DataCriacaoUtc >= dataInicio && r.DataCriacaoUtc < fimExclusivo, cancellationToken),
            TaxaOcupacaoExemplaresPercentual = totalAtivosAcervo == 0 ? 0 : Math.Round((ocupados * 100.0) / totalAtivosAcervo, 2)
        });
    }

    private static (DateTime inicio, DateTime fim) NormalizarPeriodo(DateTime? inicio, DateTime? fim)
    {
        var dataFim = (fim ?? DateTime.Today).Date;
        var dataInicio = (inicio ?? dataFim.AddDays(-30)).Date;
        if (dataInicio > dataFim)
            (dataInicio, dataFim) = (dataFim, dataInicio);

        return (dataInicio, dataFim);
    }
}
