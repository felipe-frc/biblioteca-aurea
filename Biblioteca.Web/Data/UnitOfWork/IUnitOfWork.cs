using Biblioteca.Domain.Entities;
using Biblioteca.Web.Data.Repositories;

namespace Biblioteca.Web.Data.UnitOfWork
{
    public interface IUnitOfWork : IDisposable
    {
        IRepository<Livro> Livros { get; }

        IRepository<Exemplar> Exemplares { get; }

        IRepository<Categoria> Categorias { get; }

        IRepository<Usuario> Usuarios { get; }

        IRepository<Emprestimo> Emprestimos { get; }

        IRepository<RenovacaoEmprestimo> RenovacoesEmprestimo { get; }

        IRepository<Reserva> Reservas { get; }

        IRepository<AdminAccount> AdminAccounts { get; }

        IRepository<LeitorAccount> LeitorAccounts { get; }

        IRepository<AuditLog> AuditLogs { get; }

        int SaveChanges();

        Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);

        TResult ExecuteInTransaction<TResult>(Func<TResult> operation);

        void ExecuteInTransaction(Action operation);

        Task<TResult> ExecuteInTransactionAsync<TResult>(
            Func<CancellationToken, Task<TResult>> operation,
            CancellationToken cancellationToken = default);
    }
}
