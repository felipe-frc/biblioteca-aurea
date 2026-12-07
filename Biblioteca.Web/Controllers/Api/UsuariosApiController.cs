using Biblioteca.Domain.Entities;
using Biblioteca.Web.Configuration;
using Biblioteca.Web.Constants;
using Biblioteca.Web.Data;
using Biblioteca.Web.Dtos.Circulacao;
using Biblioteca.Web.Dtos.Common;
using Biblioteca.Web.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Biblioteca.Web.Controllers.Api;

[ApiController]
[AutoValidateAntiforgeryToken]
[Route("api/v1/usuarios")]
[Authorize(Roles = "Administrador")]
public sealed class UsuariosApiController : ControllerBase
{
    private readonly BibliotecaDbContext _context;
    private readonly ILeitorAuthService _leitorAuthService;
    private readonly IAuditService _auditService;
    private readonly BibliotecaPoliciesOptions _policies;

    public UsuariosApiController(
        BibliotecaDbContext context,
        ILeitorAuthService leitorAuthService,
        IAuditService auditService,
        IOptions<BibliotecaPoliciesOptions>? policies = null)
    {
        _context = context;
        _leitorAuthService = leitorAuthService;
        _auditService = auditService;
        _policies = policies?.Value ?? new BibliotecaPoliciesOptions();
    }

    [HttpGet]
    [ProducesResponseType(typeof(PagedResultDto<UsuarioResponseDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResultDto<UsuarioResponseDto>>> GetPagedAsync(
        [FromQuery] string? busca = null,
        [FromQuery] int page = 1,
        [FromQuery] int? pageSize = null,
        CancellationToken cancellationToken = default)
    {
        var effectivePage = page < 1 ? 1 : page;
        var effectivePageSize = Math.Clamp(pageSize ?? _policies.TamanhoPaginaPadrao, 1, _policies.MaximoTamanhoPagina);

        var query = _context.Usuarios.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(busca))
        {
            var termo = busca.Trim();
            query = query.Where(u => u.Nome.Contains(termo) || u.Email.Contains(termo));
        }

        var totalItems = await query.CountAsync(cancellationToken);
        var totalPages = totalItems == 0 ? 1 : (int)Math.Ceiling(totalItems / (double)effectivePageSize);

        var items = await query
            .OrderBy(u => u.Nome)
            .ThenBy(u => u.Id)
            .Skip((effectivePage - 1) * effectivePageSize)
            .Take(effectivePageSize)
            .Select(u => new UsuarioResponseDto
            {
                Id = u.Id,
                Nome = u.Nome,
                Email = u.Email,
                PossuiAcessoLeitor = _context.LeitorAccounts.Any(a => a.UsuarioId == u.Id),
                AcessoLeitorAtivo = _context.LeitorAccounts.Any(a => a.UsuarioId == u.Id && a.IsActive),
                EmprestimosAtivos = _context.Emprestimos.Count(e => e.UsuarioId == u.Id && e.DataDevolucao == null)
            })
            .ToListAsync(cancellationToken);

        return Ok(new PagedResultDto<UsuarioResponseDto>
        {
            Items = items,
            Page = effectivePage,
            PageSize = effectivePageSize,
            TotalItems = totalItems,
            TotalPages = totalPages
        });
    }

    [HttpGet("{id:int}")]
    [ProducesResponseType(typeof(UsuarioResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<UsuarioResponseDto>> GetByIdAsync(int id, CancellationToken cancellationToken = default)
    {
        var usuario = await _context.Usuarios
            .AsNoTracking()
            .Where(u => u.Id == id)
            .Select(u => new UsuarioResponseDto
            {
                Id = u.Id,
                Nome = u.Nome,
                Email = u.Email,
                PossuiAcessoLeitor = _context.LeitorAccounts.Any(a => a.UsuarioId == u.Id),
                AcessoLeitorAtivo = _context.LeitorAccounts.Any(a => a.UsuarioId == u.Id && a.IsActive),
                EmprestimosAtivos = _context.Emprestimos.Count(e => e.UsuarioId == u.Id && e.DataDevolucao == null)
            })
            .FirstOrDefaultAsync(cancellationToken);

        if (usuario is null)
            return NotFound(new ProblemDetails { Title = "Usuário não encontrado.", Detail = Messages.ErroUsuarioNaoEncontrado, Status = StatusCodes.Status404NotFound });

        return Ok(usuario);
    }

    [HttpPost]
    [ProducesResponseType(typeof(UsuarioResponseDto), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<UsuarioResponseDto>> CreateAsync([FromBody] UsuarioRequestDto request, CancellationToken cancellationToken = default)
    {
        var emailNormalizado = request.Email.Trim().ToLowerInvariant();
        if (await _context.Usuarios.AnyAsync(u => u.Email.ToLower() == emailNormalizado, cancellationToken))
        {
            return Conflict(new ProblemDetails { Title = "E-mail já cadastrado.", Detail = Messages.ErroEmailDuplicado, Status = StatusCodes.Status409Conflict });
        }

        try
        {
            var usuario = new Usuario(request.Nome, request.Email);
            _context.Usuarios.Add(usuario);
            await _context.SaveChangesAsync(cancellationToken);
            _auditService.Record("Usuario.Criar", nameof(Usuario), usuario.Id.ToString(), "Success");

            var response = new UsuarioResponseDto { Id = usuario.Id, Nome = usuario.Nome, Email = usuario.Email };
            return CreatedAtAction(nameof(GetByIdAsync), new { id = usuario.Id }, response);
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new ProblemDetails { Title = "Dados inválidos.", Detail = ex.Message, Status = StatusCodes.Status400BadRequest });
        }
    }

    [HttpPut("{id:int}")]
    [ProducesResponseType(typeof(UsuarioResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<UsuarioResponseDto>> UpdateAsync(int id, [FromBody] UsuarioRequestDto request, CancellationToken cancellationToken = default)
    {
        var usuario = await _context.Usuarios.FirstOrDefaultAsync(u => u.Id == id, cancellationToken);
        if (usuario is null)
            return NotFound(new ProblemDetails { Title = "Usuário não encontrado.", Detail = Messages.ErroUsuarioNaoEncontrado, Status = StatusCodes.Status404NotFound });

        var emailNormalizado = request.Email.Trim().ToLowerInvariant();
        if (await _context.Usuarios.AnyAsync(u => u.Id != id && u.Email.ToLower() == emailNormalizado, cancellationToken))
            return Conflict(new ProblemDetails { Title = "E-mail já cadastrado.", Detail = Messages.ErroEmailDuplicadoOutroUsuario, Status = StatusCodes.Status409Conflict });

        try
        {
            usuario.AtualizarDados(request.Nome, request.Email);

            var contaLeitor = await _context.LeitorAccounts.FirstOrDefaultAsync(a => a.UsuarioId == id, cancellationToken);
            contaLeitor?.AtualizarEmail(usuario.Email);

            await _context.SaveChangesAsync(cancellationToken);
            _auditService.Record("Usuario.Atualizar", nameof(Usuario), id.ToString(), "Success");

            return Ok(new UsuarioResponseDto
            {
                Id = usuario.Id,
                Nome = usuario.Nome,
                Email = usuario.Email,
                PossuiAcessoLeitor = contaLeitor is not null,
                AcessoLeitorAtivo = contaLeitor?.IsActive == true
            });
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new ProblemDetails { Title = "Dados inválidos.", Detail = ex.Message, Status = StatusCodes.Status400BadRequest });
        }
    }

    [HttpDelete("{id:int}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> DeleteAsync(int id, CancellationToken cancellationToken = default)
    {
        var usuario = await _context.Usuarios.FirstOrDefaultAsync(u => u.Id == id, cancellationToken);
        if (usuario is null)
            return NotFound(new ProblemDetails { Title = "Usuário não encontrado.", Detail = Messages.ErroUsuarioNaoEncontrado, Status = StatusCodes.Status404NotFound });

        if (await _context.Emprestimos.AnyAsync(e => e.UsuarioId == id, cancellationToken))
            return Conflict(new ProblemDetails { Title = "Usuário possui histórico de empréstimos.", Detail = Messages.ErroUsuarioComHistoricoEmprestimo, Status = StatusCodes.Status409Conflict });

        if (await _context.Reservas.AnyAsync(r => r.UsuarioId == id, cancellationToken))
            return Conflict(new ProblemDetails { Title = "Usuário possui reservas vinculadas.", Status = StatusCodes.Status409Conflict });

        var contaLeitor = await _context.LeitorAccounts.FirstOrDefaultAsync(a => a.UsuarioId == id, cancellationToken);
        if (contaLeitor is not null)
            _context.LeitorAccounts.Remove(contaLeitor);

        _context.Usuarios.Remove(usuario);
        await _context.SaveChangesAsync(cancellationToken);
        _auditService.Record("Usuario.Remover", nameof(Usuario), id.ToString(), "Success");

        return NoContent();
    }

    [HttpPost("{id:int}/acesso")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public IActionResult ProvisionarAcesso(int id, [FromBody] LeitorAcessoRequestDto request)
    {
        try
        {
            _leitorAuthService.ProvisionarAcesso(id, request.Senha);
            return NoContent();
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new ProblemDetails { Title = "Senha inválida.", Detail = ex.Message, Status = StatusCodes.Status400BadRequest });
        }
        catch (InvalidOperationException ex)
        {
            return NotFound(new ProblemDetails { Title = "Usuário não encontrado.", Detail = ex.Message, Status = StatusCodes.Status404NotFound });
        }
    }

    [HttpPatch("{id:int}/acesso")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public IActionResult AlterarStatusAcesso(int id, [FromBody] LeitorAcessoStatusRequestDto request)
    {
        try
        {
            _leitorAuthService.AlterarStatusAcesso(id, request.Ativo);
            return NoContent();
        }
        catch (InvalidOperationException ex)
        {
            return NotFound(new ProblemDetails { Title = "Conta de acesso não encontrada.", Detail = ex.Message, Status = StatusCodes.Status404NotFound });
        }
    }
}
