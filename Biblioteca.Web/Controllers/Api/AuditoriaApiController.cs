using Biblioteca.Web.Configuration;
using Biblioteca.Web.Data;
using Biblioteca.Web.Dtos.Analytics;
using Biblioteca.Web.Dtos.Common;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Biblioteca.Web.Controllers.Api;

[ApiController]
[Route("api/v1/auditoria")]
[Authorize(Roles = "Administrador")]
public sealed class AuditoriaApiController : ControllerBase
{
    private readonly BibliotecaDbContext _context;
    private readonly BibliotecaPoliciesOptions _policies;

    public AuditoriaApiController(
        BibliotecaDbContext context,
        IOptions<BibliotecaPoliciesOptions>? policies = null)
    {
        _context = context;
        _policies = policies?.Value ?? new BibliotecaPoliciesOptions();
    }

    [HttpGet]
    [ProducesResponseType(typeof(PagedResultDto<AuditLogResponseDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResultDto<AuditLogResponseDto>>> GetPagedAsync(
        [FromQuery] string? entidade = null,
        [FromQuery] string? operacao = null,
        [FromQuery] int page = 1,
        [FromQuery] int? pageSize = null,
        CancellationToken cancellationToken = default)
    {
        var effectivePage = page < 1 ? 1 : page;
        var effectivePageSize = Math.Clamp(pageSize ?? _policies.TamanhoPaginaPadrao, 1, _policies.MaximoTamanhoPagina);

        var query = _context.AuditLogs.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(entidade))
            query = query.Where(a => a.EntityName == entidade.Trim());

        if (!string.IsNullOrWhiteSpace(operacao))
            query = query.Where(a => a.OperationType.Contains(operacao.Trim()));

        var totalItems = await query.CountAsync(cancellationToken);
        var totalPages = totalItems == 0 ? 1 : (int)Math.Ceiling(totalItems / (double)effectivePageSize);

        var items = await query
            .OrderByDescending(a => a.OccurredAtUtc)
            .ThenByDescending(a => a.Id)
            .Skip((effectivePage - 1) * effectivePageSize)
            .Take(effectivePageSize)
            .Select(a => new AuditLogResponseDto
            {
                Id = a.Id,
                OperationType = a.OperationType,
                OccurredAtUtc = a.OccurredAtUtc,
                ActorIdentifier = a.ActorIdentifier,
                ActorRole = a.ActorRole,
                EntityName = a.EntityName,
                EntityId = a.EntityId,
                CorrelationId = a.CorrelationId,
                Outcome = a.Outcome,
                Summary = a.Summary
            })
            .ToListAsync(cancellationToken);

        return Ok(new PagedResultDto<AuditLogResponseDto>
        {
            Items = items,
            Page = effectivePage,
            PageSize = effectivePageSize,
            TotalItems = totalItems,
            TotalPages = totalPages
        });
    }
}
