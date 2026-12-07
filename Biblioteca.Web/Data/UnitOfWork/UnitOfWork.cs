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
            Exemplares = new Repository<Exemplar>(_context);
            Categorias = new Repository<Categoria>(_context);
            Usuarios = new Repository<Usuario>(_context);
            Emprestimos = new Repository<Emprestimo>(_context);
            RenovacoesEmprestimo = new Repository<RenovacaoEmprestimo>(_context);
            Reservas = new Repository<Reserva>(_context);
            AdminAccounts = new Repository<AdminAccount>(_context);
            LeitorAccounts = new Repository<LeitorAccount>(_context);
            AuditLogs = new Repository<AuditLog>(_context);
        }

        public IRepository<Livro> Livros { get; }

        public IRepository<Exemplar> Exemplares { get; }

        public IRepository<Categoria> Categorias { get; }

        public IRepository<Usuario> Usuarios { get; }

        public IRepository<Emprestimo> Emprestimos { get; }

        public IRepository<RenovacaoEmprestimo> RenovacoesEmprestimo { get; }

        public IRepository<Reserva> Reservas { get; }

        public IRepository<AdminAccount> AdminAccounts { get; }

        public IRepository<LeitorAccount> LeitorAccounts { get; }

        public IRepository<AuditLog> AuditLogs { get; }

        public int SaveChanges()
        {
            return _context.SaveChanges();
        }

        public Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
        {
            return _context.SaveChangesAsync(cancellationToken);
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

        public async Task<TResult> ExecuteInTransactionAsync<TResult>(
            Func<CancellationToken, Task<TResult>> operation,
            CancellationToken cancellationToken = default)
        {
            if (!_context.Database.IsRelational() || _context.Database.CurrentTransaction is not null)
                return await operation(cancellationToken);

            var strategy = _context.Database.CreateExecutionStrategy();
            return await strategy.ExecuteAsync(async () =>
            {
                await using var transaction = await _context.Database.BeginTransactionAsync(cancellationToken);
                var result = await operation(cancellationToken);
                await transaction.CommitAsync(cancellationToken);
                return result;
            });
        }

        public void Dispose()
        {
            _context.Dispose();
            GC.SuppressFinalize(this);
        }
    }
}
