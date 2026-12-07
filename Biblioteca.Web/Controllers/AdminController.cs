using System.Security.Claims;
using Biblioteca.Web.Constants;
using Biblioteca.Web.Services;
using Biblioteca.Web.ViewModels;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Mvc;

namespace Biblioteca.Web.Controllers
{
    /// <summary>
    /// Controller responsavel pela autenticacao administrativa do sistema.
    /// </summary>
    [Route("admin")]
    public class AdminController : Controller
    {
        private readonly IAdminAuthService _adminAuthService;
        private readonly IAdminLoginProtectionService _loginProtectionService;
        private readonly ILogger<AdminController> _logger;

        /// <summary>
        /// Inicializa uma nova instancia do controller administrativo.
        /// </summary>
        public AdminController(
            IAdminAuthService adminAuthService,
            IAdminLoginProtectionService loginProtectionService,
            ILogger<AdminController> logger)
        {
            _adminAuthService = adminAuthService;
            _loginProtectionService = loginProtectionService;
            _logger = logger;
        }

        /// <summary>
        /// Exibe a tela de login administrativo.
        /// </summary>
        [HttpGet("login")]
        public IActionResult Login(string? returnUrl = null)
        {
            if (User.Identity?.IsAuthenticated == true)
                return RedirectToAction("Index", "Dashboard");

            ViewData["ReturnUrl"] = returnUrl;
            return View(new LoginViewModel());
        }

        /// <summary>
        /// Processa a autenticacao do administrador.
        /// </summary>
        [HttpPost("login")]
        [ValidateAntiForgeryToken]
        public async Task<IActionResult> Login(LoginViewModel model, string? returnUrl = null)
        {
            ViewData["ReturnUrl"] = returnUrl;

            if (!ModelState.IsValid)
                return View(model);

            var identificadorOrigem = ObterIdentificadorOrigem();

            if (_loginProtectionService.IsBlocked(identificadorOrigem))
            {
                _logger.LogWarning(
                    "Login administrativo bloqueado temporariamente para a origem {Origem}.",
                    identificadorOrigem);
                Response.StatusCode = StatusCodes.Status429TooManyRequests;
                ModelState.AddModelError(string.Empty, Messages.ErroMuitasTentativasLogin);
                return View(model);
            }

            var authenticationResult = _adminAuthService.Authenticate(model.Usuario, model.Senha);

            if (authenticationResult.Status == AdminAuthenticationStatus.NotProvisioned)
            {
                _logger.LogError("Nenhuma conta administrativa foi provisionada.");
                ModelState.AddModelError(string.Empty, Messages.ErroCredenciaisAdminNaoConfiguradas);
                return View(model);
            }

            if (!authenticationResult.Succeeded)
            {
                _loginProtectionService.RegisterFailedAttempt(identificadorOrigem);
                _logger.LogWarning(
                    "Tentativa de login administrativo invalida para a origem {Origem}.",
                    identificadorOrigem);
                ModelState.AddModelError(string.Empty, Messages.ErroCredenciaisInvalidas);
                return View(model);
            }

            _loginProtectionService.Reset(identificadorOrigem);
            var adminAccount = authenticationResult.Account!;

            var claims = new List<Claim>
            {
                new Claim(ClaimTypes.Name, adminAccount.Username),
                new Claim(ClaimTypes.Role, "Administrador")
            };

            var identity = new ClaimsIdentity(claims, CookieAuthenticationDefaults.AuthenticationScheme);
            var principal = new ClaimsPrincipal(identity);

            var propriedades = new AuthenticationProperties
            {
                IsPersistent = model.LembrarMe,
                ExpiresUtc = DateTimeOffset.UtcNow.AddHours(8)
            };

            await HttpContext.SignInAsync(
                CookieAuthenticationDefaults.AuthenticationScheme,
                principal,
                propriedades);

            _logger.LogInformation(
                "Login administrativo realizado com sucesso para a conta {Username}.",
                adminAccount.Username);

            if (!string.IsNullOrWhiteSpace(returnUrl) && Url.IsLocalUrl(returnUrl))
                return Redirect(returnUrl);

            return RedirectToAction("Index", "Dashboard");
        }

        /// <summary>
        /// Realiza o logout do administrador autenticado.
        /// </summary>
        [HttpPost("logout")]
        [ValidateAntiForgeryToken]
        public async Task<IActionResult> Logout()
        {
            await HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);

            TempData["Sucesso"] = Messages.LogoutRealizado;
            return RedirectToAction(nameof(Login));
        }

        private string ObterIdentificadorOrigem()
        {
            return HttpContext.Connection.RemoteIpAddress?.ToString() ?? "desconhecido";
        }
    }
}
