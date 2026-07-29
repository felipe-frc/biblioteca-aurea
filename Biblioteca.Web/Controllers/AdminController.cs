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
        private readonly IConfiguration _configuration;
        private readonly IAdminLoginProtectionService _loginProtectionService;
        private readonly ILogger<AdminController> _logger;

        /// <summary>
        /// Inicializa uma nova instancia do controller administrativo.
        /// </summary>
        public AdminController(
            IConfiguration configuration,
            IAdminLoginProtectionService loginProtectionService,
            ILogger<AdminController> logger)
        {
            _configuration = configuration;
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
                ModelState.AddModelError(string.Empty, Messages.ErroMuitasTentativasLogin);
                return View(model);
            }

            var adminUser = _configuration["AdminCredentials:Username"];
            var adminPassword = _configuration["AdminCredentials:Password"];

            if (string.IsNullOrWhiteSpace(adminUser) || string.IsNullOrWhiteSpace(adminPassword))
            {
                _logger.LogError("Credenciais administrativas nao configuradas.");
                ModelState.AddModelError(string.Empty, Messages.ErroCredenciaisAdminNaoConfiguradas);
                return View(model);
            }

            bool credenciaisValidas =
                string.Equals(model.Usuario, adminUser, StringComparison.Ordinal) &&
                string.Equals(model.Senha, adminPassword, StringComparison.Ordinal);

            if (!credenciaisValidas)
            {
                _loginProtectionService.RegisterFailedAttempt(identificadorOrigem);
                _logger.LogWarning("Tentativa de login administrativo invalida para o usuario {Usuario}.", model.Usuario);
                ModelState.AddModelError(string.Empty, Messages.ErroCredenciaisInvalidas);
                return View(model);
            }

            _loginProtectionService.Reset(identificadorOrigem);

            var claims = new List<Claim>
            {
                new Claim(ClaimTypes.Name, model.Usuario),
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

            _logger.LogInformation("Login administrativo realizado com sucesso para o usuario {Usuario}.", model.Usuario);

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
