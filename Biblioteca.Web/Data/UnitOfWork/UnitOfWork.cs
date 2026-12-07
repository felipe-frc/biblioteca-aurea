using Biblioteca.Domain.Entities;
using Biblioteca.Web.Data.Repositories;
using Microsoft.EntityFrameworkCore;

namespace Biblioteca.Web.Data.UnitOfWork
{
    public class UnitOfWork : IUnitOfWork
    {
        private readonly BibliotecaDbContext _context;

        public UnitOfWork(BibliotecaDbContext context)
        {
            _context = context;
            Livros = new Repository<Livro>(_context);
            Usuarios = new Repository<Usuario>(_context);
            Emprestimos = new Repository<Emprestimo>(_context);
            AdminAccounts = new Repository<AdminAccount>(_context);
        }

        public IRepository<Livro> Livros { get; }

        public IRepository<Usuario> Usuarios { get; }

        public IRepository<Emprestimo> Emprestimos { get; }

        public IRepository<AdminAccount> AdminAccounts { get; }

        public int SaveChanges()
        {
            return _context.SaveChanges();
        }

        public TResult ExecuteInTransaction<TResult>(Func<TResult> operation)
        {
            if (!_context.Database.IsRelational() || _context.Database.CurrentTransaction is not null)
                return operation();

            var strategy = _context.Database.CreateExecutionStrategy();
            return strategy.Execute(() =>
            {
                using var transaction = _context.Database.BeginTransaction();
                var result = operation();
                transaction.Commit();
                return result;
            });
        }

        public void ExecuteInTransaction(Action operation)
        {
            ExecuteInTransaction(() =>
            {
                operation();
                return true;
            });
        }

        public void Dispose()
        {
            _context.Dispose();
            GC.SuppressFinalize(this);
        }
    }
}
