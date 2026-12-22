using System.Diagnostics;
using Biblioteca.Web.Models;
using Biblioteca.Web.Data;
using Biblioteca.Web.ViewModels;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Biblioteca.Web.Controllers
{
    /// <summary>
    /// Controller responsável pelas páginas públicas gerais da aplicação.
    /// </summary>
    public class HomeController : Controller
    {
        private readonly BibliotecaDbContext _context;

        public HomeController(BibliotecaDbContext context) => _context = context;

        /// <summary>
        /// Exibe a página inicial pública da Biblioteca Áurea.
        /// </summary>
        public async Task<IActionResult> Index(CancellationToken cancellationToken = default)
        {
            var categorias = await _context.Categorias.AsNoTracking().ToListAsync(cancellationToken);
            return View(HomeIndexViewModel.Criar(categorias));
        }

        /// <summary>
        /// Exibe a página de erro da aplicação.
        /// </summary>
        [ResponseCache(Duration = 0, Location = ResponseCacheLocation.None, NoStore = true)]
        public IActionResult Error()
        {
            return View(new ErrorViewModel { RequestId = Activity.Current?.Id ?? HttpContext.TraceIdentifier });
        }
    }
}
