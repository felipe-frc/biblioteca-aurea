using Biblioteca.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace Biblioteca.Web.Data
{
    public class BibliotecaDbContext : DbContext
    {
        public BibliotecaDbContext(DbContextOptions<BibliotecaDbContext> options)
            : base(options)
        {
        }

        public DbSet<Livro> Livros => Set<Livro>();
        public DbSet<Exemplar> Exemplares => Set<Exemplar>();
        public DbSet<Categoria> Categorias => Set<Categoria>();
        public DbSet<LivroCategoria> LivroCategorias => Set<LivroCategoria>();
        public DbSet<Usuario> Usuarios => Set<Usuario>();
        public DbSet<Emprestimo> Emprestimos => Set<Emprestimo>();
        public DbSet<RenovacaoEmprestimo> RenovacoesEmprestimo => Set<RenovacaoEmprestimo>();
        public DbSet<Reserva> Reservas => Set<Reserva>();
        public DbSet<AdminAccount> AdminAccounts => Set<AdminAccount>();
        public DbSet<LeitorAccount> LeitorAccounts => Set<LeitorAccount>();
        public DbSet<AuditLog> AuditLogs => Set<AuditLog>();

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            base.OnModelCreating(modelBuilder);

            ConfigurarLivro(modelBuilder);
            ConfigurarExemplar(modelBuilder);
            ConfigurarCategoria(modelBuilder);
            ConfigurarLivroCategoria(modelBuilder);
            ConfigurarUsuario(modelBuilder);
            ConfigurarEmprestimo(modelBuilder);
            ConfigurarRenovacaoEmprestimo(modelBuilder);
            ConfigurarReserva(modelBuilder);
            ConfigurarAdminAccount(modelBuilder);
            ConfigurarLeitorAccount(modelBuilder);
            ConfigurarAuditLog(modelBuilder);
        }

        private static void ConfigurarLivro(ModelBuilder modelBuilder)
        {
            modelBuilder.Entity<Livro>(entity =>
            {
                entity.ToTable("Livros");

                entity.HasKey(l => l.Id);

                entity.Property(l => l.Id)
                    .ValueGeneratedOnAdd();

                entity.Ignore(l => l.AnoPublicacao);
                entity.Ignore(l => l.CapaUrlEfetiva);

                entity.Property(l => l.Titulo)
                    .IsRequired()
                    .HasColumnType("nvarchar(150)")
                    .HasMaxLength(Livro.TituloMaxLength);

                entity.Property(l => l.Subtitulo)
                    .HasColumnType("nvarchar(150)")
                    .HasMaxLength(Livro.SubtituloMaxLength);

                entity.Property(l => l.Autor)
                    .IsRequired()
                    .HasColumnType("nvarchar(120)")
                    .HasMaxLength(Livro.AutorMaxLength);

                entity.Property(l => l.Editora)
                    .IsRequired()
                    .HasColumnType("nvarchar(120)")
                    .HasMaxLength(Livro.EditoraMaxLength);

                entity.Property(l => l.Edicao)
                    .IsRequired()
                    .HasColumnType("nvarchar(50)")
                    .HasMaxLength(Livro.EdicaoMaxLength);

                entity.Property(l => l.Isbn10)
                    .HasColumnType("nvarchar(10)")
                    .HasMaxLength(Livro.Isbn10MaxLength);

                entity.Property(l => l.Isbn13)
                    .HasColumnType("nvarchar(13)")
                    .HasMaxLength(Livro.Isbn13MaxLength);

                entity.Property(l => l.Sinopse)
                    .HasColumnType("nvarchar(2000)")
                    .HasMaxLength(Livro.SinopseMaxLength);

                entity.Property(l => l.Idioma)
                    .HasColumnType("nvarchar(50)")
                    .HasMaxLength(Livro.IdiomaMaxLength);

                entity.Property(l => l.CapaUrl)
                    .HasColumnType("nvarchar(500)")
                    .HasMaxLength(Livro.CapaUrlMaxLength);

                entity.Property(l => l.DataPublicacao)
                    .IsRequired()
                    .HasColumnType("datetime2");

                entity.Property(l => l.NumeroPaginas)
                    .IsRequired()
                    .HasColumnType("int");

                entity.Property(l => l.Disponivel)
                    .IsRequired()
                    .HasColumnType("bit")
                    .IsConcurrencyToken();

                entity.Property(l => l.DataCadastroUtc)
                    .IsRequired()
                    .HasColumnType("datetime2")
                    .HasDefaultValueSql("GETUTCDATE()");

                entity.HasIndex(l => l.Titulo)
                    .HasDatabaseName("IX_Livros_Titulo");

                entity.HasIndex(l => l.Autor)
                    .HasDatabaseName("IX_Livros_Autor");

                entity.HasIndex(l => l.Editora)
                    .HasDatabaseName("IX_Livros_Editora");

                entity.HasIndex(l => l.DataPublicacao)
                    .HasDatabaseName("IX_Livros_DataPublicacao");

                entity.HasIndex(l => l.Isbn10, "UX_Livros_Isbn10")
                    .IsUnique()
                    .HasFilter("[Isbn10] IS NOT NULL");

                entity.HasIndex(l => l.Isbn13, "UX_Livros_Isbn13")
                    .IsUnique()
                    .HasFilter("[Isbn13] IS NOT NULL");
            });
        }

        private static void ConfigurarExemplar(ModelBuilder modelBuilder)
        {
            modelBuilder.Entity<Exemplar>(entity =>
            {
                entity.ToTable("Exemplares");

                entity.HasKey(e => e.Id);

                entity.Property(e => e.Id)
                    .ValueGeneratedOnAdd();

                entity.Property(e => e.LivroId)
                    .IsRequired()
                    .HasColumnType("int");

                entity.Property(e => e.CodigoPatrimonial)
                    .IsRequired()
                    .HasColumnType("nvarchar(64)")
                    .HasMaxLength(Exemplar.CodigoPatrimonialMaxLength);

                entity.Property(e => e.Localizacao)
                    .HasColumnType("nvarchar(120)")
                    .HasMaxLength(Exemplar.LocalizacaoMaxLength);

                entity.Property(e => e.EstadoConservacao)
                    .HasColumnType("nvarchar(80)")
                    .HasMaxLength(Exemplar.EstadoConservacaoMaxLength);

                entity.Property(e => e.Status)
                    .IsRequired()
                    .HasConversion<int>()
                    .HasColumnType("int")
                    .IsConcurrencyToken();

                entity.Property(e => e.DataCadastroUtc)
                    .IsRequired()
                    .HasColumnType("datetime2");

                entity.HasOne(e => e.Livro)
                    .WithMany(l => l.Exemplares)
                    .HasForeignKey(e => e.LivroId)
                    .OnDelete(DeleteBehavior.Restrict);

                entity.HasIndex(e => e.CodigoPatrimonial)
                    .IsUnique()
                    .HasDatabaseName("UX_Exemplares_CodigoPatrimonial");

                entity.HasIndex(e => new { e.LivroId, e.Status })
                    .HasDatabaseName("IX_Exemplares_LivroId_Status");
            });
        }

        private static void ConfigurarCategoria(ModelBuilder modelBuilder)
        {
            modelBuilder.Entity<Categoria>(entity =>
            {
                entity.ToTable("Categorias");

                entity.HasKey(c => c.Id);

                entity.Property(c => c.Id)
                    .ValueGeneratedOnAdd();

                entity.Property(c => c.Nome)
                    .IsRequired()
                    .HasColumnType("nvarchar(80)")
                    .HasMaxLength(Categoria.NomeMaxLength);

                entity.Property(c => c.NomeNormalizado)
                    .IsRequired()
                    .HasColumnType("nvarchar(80)")
                    .HasMaxLength(Categoria.NomeMaxLength);

                entity.Property(c => c.Descricao)
                    .HasColumnType("nvarchar(300)")
                    .HasMaxLength(Categoria.DescricaoMaxLength);

                entity.Property(c => c.DataCadastroUtc)
                    .IsRequired()
                    .HasColumnType("datetime2");

                entity.HasIndex(c => c.NomeNormalizado)
                    .IsUnique()
                    .HasDatabaseName("UX_Categorias_NomeNormalizado");
            });
        }

        private static void ConfigurarLivroCategoria(ModelBuilder modelBuilder)
        {
            modelBuilder.Entity<LivroCategoria>(entity =>
            {
                entity.ToTable("LivroCategorias");

                entity.HasKey(lc => new { lc.LivroId, lc.CategoriaId });

                entity.HasOne(lc => lc.Livro)
                    .WithMany(l => l.LivroCategorias)
                    .HasForeignKey(lc => lc.LivroId)
                    .OnDelete(DeleteBehavior.Cascade);

                entity.HasOne(lc => lc.Categoria)
                    .WithMany(c => c.LivroCategorias)
                    .HasForeignKey(lc => lc.CategoriaId)
                    .OnDelete(DeleteBehavior.Restrict);

                entity.HasIndex(lc => lc.CategoriaId)
                    .HasDatabaseName("IX_LivroCategorias_CategoriaId");
            });
        }

        private static void ConfigurarUsuario(ModelBuilder modelBuilder)
        {
            modelBuilder.Entity<Usuario>(entity =>
            {
                entity.ToTable("Usuarios");

                entity.HasKey(u => u.Id);

                entity.Property(u => u.Id)
                    .ValueGeneratedOnAdd();

                entity.Property(u => u.Nome)
                    .IsRequired()
                    .HasColumnType("nvarchar(100)")
                    .HasMaxLength(Usuario.NomeMaxLength);

                entity.Property(u => u.Email)
                    .IsRequired()
                    .HasColumnType("nvarchar(254)")
                    .HasMaxLength(Usuario.EmailMaxLength);

                entity.HasIndex(u => u.Email)
                    .IsUnique()
                    .HasDatabaseName("IX_Usuarios_Email");
            });
        }

        private static void ConfigurarEmprestimo(ModelBuilder modelBuilder)
        {
            modelBuilder.Entity<Emprestimo>(entity =>
            {
                entity.ToTable("Emprestimos");

                entity.HasKey(e => e.Id);

                entity.Property(e => e.Id)
                    .ValueGeneratedOnAdd();

                entity.Property(e => e.LivroId)
                    .IsRequired()
                    .HasColumnType("int");

                entity.Property(e => e.ExemplarId)
                    .HasColumnType("int");

                entity.Property(e => e.UsuarioId)
                    .IsRequired()
                    .HasColumnType("int");

                entity.Property(e => e.DataEmprestimo)
                    .IsRequired()
                    .HasColumnType("datetime2");

                entity.Property(e => e.DataPrevistaDevolucao)
                    .IsRequired()
                    .HasColumnType("datetime2");

                entity.Property(e => e.DataDevolucao)
                    .HasColumnType("datetime2");

                entity.Property(e => e.Status)
                    .IsRequired()
                    .HasConversion<int>()
                    .HasColumnType("int");

                entity.Property(e => e.QuantidadeRenovacoes)
                    .IsRequired()
                    .HasColumnType("int")
                    .HasDefaultValue(0);

                entity.HasOne(e => e.Livro)
                    .WithMany()
                    .HasForeignKey(e => e.LivroId)
                    .OnDelete(DeleteBehavior.Restrict);

                entity.HasOne(e => e.Exemplar)
                    .WithMany()
                    .HasForeignKey(e => e.ExemplarId)
                    .OnDelete(DeleteBehavior.Restrict);

                entity.HasOne(e => e.Usuario)
                    .WithMany()
                    .HasForeignKey(e => e.UsuarioId)
                    .OnDelete(DeleteBehavior.Restrict);

                entity.HasIndex(e => e.LivroId, "IX_Emprestimos_LivroId");

                entity.HasIndex(e => e.ExemplarId, "IX_Emprestimos_ExemplarId");

                entity.HasIndex(e => e.ExemplarId, "UX_Emprestimos_ExemplarId_Ativo")
                    .IsUnique()
                    .HasFilter("[DataDevolucao] IS NULL AND [ExemplarId] IS NOT NULL");

                entity.HasIndex(e => e.UsuarioId)
                    .HasDatabaseName("IX_Emprestimos_UsuarioId");

                entity.HasIndex(e => e.Status)
                    .HasDatabaseName("IX_Emprestimos_Status");

                entity.HasIndex(e => e.DataPrevistaDevolucao)
                    .HasDatabaseName("IX_Emprestimos_DataPrevistaDevolucao");
            });
        }

        private static void ConfigurarRenovacaoEmprestimo(ModelBuilder modelBuilder)
        {
            modelBuilder.Entity<RenovacaoEmprestimo>(entity =>
            {
                entity.ToTable("RenovacoesEmprestimo");

                entity.HasKey(r => r.Id);

                entity.Property(r => r.Id)
                    .ValueGeneratedOnAdd();

                entity.Property(r => r.EmprestimoId)
                    .IsRequired()
                    .HasColumnType("int");

                entity.Property(r => r.DataRenovacaoUtc)
                    .IsRequired()
                    .HasColumnType("datetime2");

                entity.Property(r => r.DataPrevistaAnterior)
                    .IsRequired()
                    .HasColumnType("datetime2");

                entity.Property(r => r.NovaDataPrevista)
                    .IsRequired()
                    .HasColumnType("datetime2");

                entity.Property(r => r.RealizadoPor)
                    .IsRequired()
                    .HasColumnType("nvarchar(100)")
                    .HasMaxLength(RenovacaoEmprestimo.RealizadoPorMaxLength);

                entity.HasOne(r => r.Emprestimo)
                    .WithMany(e => e.Renovacoes)
                    .HasForeignKey(r => r.EmprestimoId)
                    .OnDelete(DeleteBehavior.Restrict);

                entity.HasIndex(r => r.EmprestimoId)
                    .HasDatabaseName("IX_RenovacoesEmprestimo_EmprestimoId");
            });
        }

        private static void ConfigurarReserva(ModelBuilder modelBuilder)
        {
            modelBuilder.Entity<Reserva>(entity =>
            {
                entity.ToTable("Reservas");

                entity.HasKey(r => r.Id);

                entity.Property(r => r.Id)
                    .ValueGeneratedOnAdd();

                entity.Property(r => r.LivroId)
                    .IsRequired()
                    .HasColumnType("int");

                entity.Property(r => r.UsuarioId)
                    .IsRequired()
                    .HasColumnType("int");

                entity.Property(r => r.ExemplarId)
                    .HasColumnType("int");

                entity.Property(r => r.Status)
                    .IsRequired()
                    .HasConversion<int>()
                    .HasColumnType("int")
                    .IsConcurrencyToken();

                entity.Property(r => r.DataCriacaoUtc)
                    .IsRequired()
                    .HasColumnType("datetime2");

                entity.Property(r => r.DataDisponibilizacaoUtc)
                    .HasColumnType("datetime2");

                entity.Property(r => r.DataExpiracaoRetiradaUtc)
                    .HasColumnType("datetime2");

                entity.Property(r => r.DataConclusaoUtc)
                    .HasColumnType("datetime2");

                entity.HasOne(r => r.Livro)
                    .WithMany()
                    .HasForeignKey(r => r.LivroId)
                    .OnDelete(DeleteBehavior.Restrict);

                entity.HasOne(r => r.Usuario)
                    .WithMany()
                    .HasForeignKey(r => r.UsuarioId)
                    .OnDelete(DeleteBehavior.Restrict);

                entity.HasOne(r => r.Exemplar)
                    .WithMany()
                    .HasForeignKey(r => r.ExemplarId)
                    .OnDelete(DeleteBehavior.Restrict);

                entity.HasIndex(r => new { r.LivroId, r.Status, r.DataCriacaoUtc, r.Id })
                    .HasDatabaseName("IX_Reservas_Fila");

                entity.HasIndex(r => new { r.LivroId, r.UsuarioId }, "UX_Reservas_Livro_Usuario_Ativa")
                    .IsUnique()
                    .HasFilter("[Status] IN (0, 1)");

                entity.HasIndex(r => r.ExemplarId, "UX_Reservas_Exemplar_Reservado")
                    .IsUnique()
                    .HasFilter("[ExemplarId] IS NOT NULL AND [Status] = 1");
            });
        }

        private static void ConfigurarAdminAccount(ModelBuilder modelBuilder)
        {
            modelBuilder.Entity<AdminAccount>(entity =>
            {
                entity.ToTable("AdminAccounts");

                entity.HasKey(a => a.Id);

                entity.Property(a => a.Id)
                    .ValueGeneratedOnAdd();

                entity.Property(a => a.Username)
                    .IsRequired()
                    .HasColumnType("nvarchar(64)")
                    .HasMaxLength(AdminAccount.UsernameMaxLength);

                entity.Property(a => a.NormalizedUsername)
                    .IsRequired()
                    .HasColumnType("nvarchar(64)")
                    .HasMaxLength(AdminAccount.UsernameMaxLength);

                entity.Property(a => a.PasswordHash)
                    .IsRequired()
                    .HasColumnType("nvarchar(512)")
                    .HasMaxLength(AdminAccount.PasswordHashMaxLength);

                entity.Property(a => a.IsActive)
                    .IsRequired()
                    .HasColumnType("bit");

                entity.Property(a => a.CreatedAtUtc)
                    .IsRequired()
                    .HasColumnType("datetime2");

                entity.Property(a => a.LastLoginAtUtc)
                    .HasColumnType("datetime2");

                entity.HasIndex(a => a.NormalizedUsername)
                    .IsUnique()
                    .HasDatabaseName("IX_AdminAccounts_NormalizedUsername");
            });
        }

        private static void ConfigurarLeitorAccount(ModelBuilder modelBuilder)
        {
            modelBuilder.Entity<LeitorAccount>(entity =>
            {
                entity.ToTable("LeitorAccounts");

                entity.HasKey(a => a.Id);

                entity.Property(a => a.Id)
                    .ValueGeneratedOnAdd();

                entity.Property(a => a.UsuarioId)
                    .IsRequired()
                    .HasColumnType("int");

                entity.Property(a => a.EmailNormalized)
                    .IsRequired()
                    .HasColumnType("nvarchar(254)")
                    .HasMaxLength(LeitorAccount.EmailMaxLength);

                entity.Property(a => a.PasswordHash)
                    .IsRequired()
                    .HasColumnType("nvarchar(512)")
                    .HasMaxLength(LeitorAccount.PasswordHashMaxLength);

                entity.Property(a => a.IsActive)
                    .IsRequired()
                    .HasColumnType("bit");

                entity.Property(a => a.CreatedAtUtc)
                    .IsRequired()
                    .HasColumnType("datetime2");

                entity.Property(a => a.LastLoginAtUtc)
                    .HasColumnType("datetime2");

                entity.HasOne(a => a.Usuario)
                    .WithOne()
                    .HasForeignKey<LeitorAccount>(a => a.UsuarioId)
                    .OnDelete(DeleteBehavior.Restrict);

                entity.HasIndex(a => a.UsuarioId)
                    .IsUnique()
                    .HasDatabaseName("UX_LeitorAccounts_UsuarioId");

                entity.HasIndex(a => a.EmailNormalized)
                    .IsUnique()
                    .HasDatabaseName("UX_LeitorAccounts_EmailNormalized");
            });
        }

        private static void ConfigurarAuditLog(ModelBuilder modelBuilder)
        {
            modelBuilder.Entity<AuditLog>(entity =>
            {
                entity.ToTable("AuditLogs");

                entity.HasKey(a => a.Id);

                entity.Property(a => a.Id)
                    .ValueGeneratedOnAdd();

                entity.Property(a => a.OperationType)
                    .IsRequired()
                    .HasColumnType("nvarchar(80)")
                    .HasMaxLength(AuditLog.OperationTypeMaxLength);

                entity.Property(a => a.OccurredAtUtc)
                    .IsRequired()
                    .HasColumnType("datetime2");

                entity.Property(a => a.ActorIdentifier)
                    .HasColumnType("nvarchar(100)")
                    .HasMaxLength(AuditLog.ActorIdentifierMaxLength);

                entity.Property(a => a.ActorRole)
                    .HasColumnType("nvarchar(40)")
                    .HasMaxLength(AuditLog.ActorRoleMaxLength);

                entity.Property(a => a.EntityName)
                    .IsRequired()
                    .HasColumnType("nvarchar(80)")
                    .HasMaxLength(AuditLog.EntityNameMaxLength);

                entity.Property(a => a.EntityId)
                    .HasColumnType("nvarchar(64)")
                    .HasMaxLength(AuditLog.EntityIdMaxLength);

                entity.Property(a => a.CorrelationId)
                    .HasColumnType("nvarchar(64)")
                    .HasMaxLength(AuditLog.CorrelationIdMaxLength);

                entity.Property(a => a.Outcome)
                    .IsRequired()
                    .HasColumnType("nvarchar(32)")
                    .HasMaxLength(AuditLog.OutcomeMaxLength);

                entity.Property(a => a.Summary)
                    .HasColumnType("nvarchar(300)")
                    .HasMaxLength(AuditLog.SummaryMaxLength);

                entity.HasIndex(a => a.OccurredAtUtc)
                    .HasDatabaseName("IX_AuditLogs_OccurredAtUtc");

                entity.HasIndex(a => new { a.EntityName, a.EntityId })
                    .HasDatabaseName("IX_AuditLogs_Entity");

                entity.HasIndex(a => a.OperationType)
                    .HasDatabaseName("IX_AuditLogs_OperationType");
            });
        }
    }
}
