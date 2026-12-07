using System.Security.Claims;
using Biblioteca.Web.Constants;
using Biblioteca.Web.Dtos.Auth;
using Biblioteca.Web.Services;
using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Biblioteca.Web.Controllers.Api;

[ApiController]
[AutoValidateAntiforgeryToken]
[Route("api/v1/auth")]
public sealed class AuthApiController : ControllerBase
{
    private readonly IAdminAuthService _adminAuthService;
    private readonly ILeitorAuthService _leitorAuthService;
    private readonly IAdminLoginProtectionService _loginProtectionService;
    private readonly IAntiforgery _antiforgery;
    private readonly IAuditService _auditService;

    public AuthApiController(
        IAdminAuthService adminAuthService,
        ILeitorAuthService leitorAuthService,
        IAdminLoginProtectionService loginProtectionService,
        IAntiforgery antiforgery,
        IAuditService auditService)
    {
        _adminAuthService = adminAuthService;
        _leitorAuthService = leitorAuthService;
        _loginProtectionService = loginProtectionService;
        _antiforgery = antiforgery;
        _auditService = auditService;
    }

    [HttpPost("login")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(SessionResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public async Task<ActionResult<SessionResponseDto>> Login([FromBody] LoginRequestDto request)
    {
        var origem = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "desconhecido";
        var chaveProtecao = $"api:{origem}";

        if (_loginProtectionService.IsBlocked(chaveProtecao))
        {
            return StatusCode(StatusCodes.Status429TooManyRequests, new ProblemDetails
            {
                Title = "Muitas tentativas de autenticação.",
                Detail = Messages.ErroMuitasTentativasLogin,
                Status = StatusCodes.Status429TooManyRequests
            });
        }

        // 1. Tenta autenticação administrativa
        var adminResult = _adminAuthService.Authenticate(request.Identificador, request.Senha);
        if (adminResult.Succeeded && adminResult.Account is not null)
        {
            _loginProtectionService.Reset(chaveProtecao);
            var claims = new List<Claim>
            {
                new(ClaimTypes.Name, adminResult.Account.Username),
                new(ClaimTypes.Role, "Administrador")
            };

            await SignInAsync(claims, request.LembrarMe);
            _auditService.Record("Auth.Login", "AdminAccount", adminResult.Account.Id.ToString(), "Success");

            return Ok(new SessionResponseDto
            {
                Autenticado = true,
                Nome = adminResult.Account.Username,
                Papel = "Administrador"
            });
        }

        // 2. Tenta autenticação de leitor
        var leitorResult = _leitorAuthService.Authenticate(request.Identificador, request.Senha);
        if (leitorResult.Succeeded && leitorResult.Account is not null)
        {
            _loginProtectionService.Reset(chaveProtecao);
            var claims = new List<Claim>
            {
                new(ClaimTypes.NameIdentifier, leitorResult.Account.UsuarioId.ToString()),
                new(ClaimTypes.Name, leitorResult.Account.Usuario?.Email ?? request.Identificador.Trim().ToLowerInvariant()),
                new(ClaimTypes.Role, "Leitor")
            };

            await SignInAsync(claims, request.LembrarMe);
            _auditService.Record("Auth.Login", "LeitorAccount", leitorResult.Account.Id.ToString(), "Success");

            return Ok(new SessionResponseDto
            {
                Autenticado = true,
                Nome = leitorResult.Account.Usuario?.Nome ?? leitorResult.Account.EmailNormalized,
                Papel = "Leitor",
                UsuarioId = leitorResult.Account.UsuarioId
            });
        }

        _loginProtectionService.RegisterFailedAttempt(chaveProtecao);
        return Unauthorized(new ProblemDetails
        {
            Title = "Credenciais inválidas.",
            Detail = Messages.ErroCredenciaisInvalidas,
            Status = StatusCodes.Status401Unauthorized
        });
    }

    [HttpPost("logout")]
    [Authorize]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Logout()
    {
        await HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
        return NoContent();
    }

    [HttpGet("session")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(SessionResponseDto), StatusCodes.Status200OK)]
    public ActionResult<SessionResponseDto> GetSession()
    {
        if (User.Identity?.IsAuthenticated != true)
            return Ok(new SessionResponseDto { Autenticado = false });

        int? usuarioId = int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var parsed)
            ? parsed
            : null;

        return Ok(new SessionResponseDto
        {
            Autenticado = true,
            Nome = User.Identity.Name,
            Papel = User.FindFirstValue(ClaimTypes.Role),
            UsuarioId = usuarioId
        });
    }

    [HttpPost("change-password")]
    [Authorize]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public IActionResult ChangePassword([FromBody] ChangePasswordRequestDto request)
    {
        try
        {
            var papel = User.FindFirstValue(ClaimTypes.Role);
            if (string.Equals(papel, "Administrador", StringComparison.Ordinal))
            {
                _adminAuthService.AlterarSenha(User.Identity?.Name ?? string.Empty, request.SenhaAtual, request.NovaSenha);
                _auditService.Record("Auth.ChangePassword", "AdminAccount", User.Identity?.Name, "Success");
                return NoContent();
            }

            if (string.Equals(papel, "Leitor", StringComparison.Ordinal) &&
                int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var usuarioId))
            {
                _leitorAuthService.AlterarSenha(usuarioId, request.SenhaAtual, request.NovaSenha);
                return NoContent();
            }

            return Forbid();
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new ProblemDetails
            {
                Title = "Senha inválida.",
                Detail = ex.Message,
                Status = StatusCodes.Status400BadRequest
            });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new ProblemDetails
            {
                Title = "Não foi possível alterar a senha.",
                Detail = ex.Message,
                Status = StatusCodes.Status400BadRequest
            });
        }
    }

    [HttpGet("antiforgery-token")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(AntiforgeryTokenResponseDto), StatusCodes.Status200OK)]
    public ActionResult<AntiforgeryTokenResponseDto> GetAntiforgeryToken()
    {
        var tokens = _antiforgery.GetAndStoreTokens(HttpContext);
        return Ok(new AntiforgeryTokenResponseDto
        {
            HeaderName = tokens.HeaderName ?? "X-CSRF-TOKEN",
            RequestToken = tokens.RequestToken ?? string.Empty
        });
    }

    private async Task SignInAsync(List<Claim> claims, bool lembrarMe)
    {
        var identity = new ClaimsIdentity(claims, CookieAuthenticationDefaults.AuthenticationScheme);
        var principal = new ClaimsPrincipal(identity);
        var properties = new AuthenticationProperties
        {
            IsPersistent = lembrarMe,
            ExpiresUtc = DateTimeOffset.UtcNow.AddHours(8)
        };

        await HttpContext.SignInAsync(
            CookieAuthenticationDefaults.AuthenticationScheme,
            principal,
            properties);
    }
}
