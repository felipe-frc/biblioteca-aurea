using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Biblioteca.Web.Migrations
{
    /// <inheritdoc />
    public partial class EvolveBibliotecaV4Backend : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "UX_Emprestimos_LivroId_Ativo",
                table: "Emprestimos");

            migrationBuilder.AddColumn<string>(
                name: "CapaUrl",
                table: "Livros",
                type: "nvarchar(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "DataCadastroUtc",
                table: "Livros",
                type: "datetime2",
                nullable: false,
                defaultValueSql: "GETUTCDATE()");

            migrationBuilder.AddColumn<string>(
                name: "Idioma",
                table: "Livros",
                type: "nvarchar(50)",
                maxLength: 50,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Isbn10",
                table: "Livros",
                type: "nvarchar(10)",
                maxLength: 10,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Isbn13",
                table: "Livros",
                type: "nvarchar(13)",
                maxLength: 13,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Sinopse",
                table: "Livros",
                type: "nvarchar(2000)",
                maxLength: 2000,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Subtitulo",
                table: "Livros",
                type: "nvarchar(150)",
                maxLength: 150,
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "ExemplarId",
                table: "Emprestimos",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "QuantidadeRenovacoes",
                table: "Emprestimos",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.CreateTable(
                name: "AuditLogs",
                columns: table => new
                {
                    Id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    OperationType = table.Column<string>(type: "nvarchar(80)", maxLength: 80, nullable: false),
                    OccurredAtUtc = table.Column<DateTime>(type: "datetime2", nullable: false),
                    ActorIdentifier = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                    ActorRole = table.Column<string>(type: "nvarchar(40)", maxLength: 40, nullable: true),
                    EntityName = table.Column<string>(type: "nvarchar(80)", maxLength: 80, nullable: false),
                    EntityId = table.Column<string>(type: "nvarchar(64)", maxLength: 64, nullable: true),
                    CorrelationId = table.Column<string>(type: "nvarchar(64)", maxLength: 64, nullable: true),
                    Outcome = table.Column<string>(type: "nvarchar(32)", maxLength: 32, nullable: false),
                    Summary = table.Column<string>(type: "nvarchar(300)", maxLength: 300, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AuditLogs", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "Categorias",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    Nome = table.Column<string>(type: "nvarchar(80)", maxLength: 80, nullable: false),
                    NomeNormalizado = table.Column<string>(type: "nvarchar(80)", maxLength: 80, nullable: false),
                    Descricao = table.Column<string>(type: "nvarchar(300)", maxLength: 300, nullable: true),
                    DataCadastroUtc = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Categorias", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "Exemplares",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    LivroId = table.Column<int>(type: "int", nullable: false),
                    CodigoPatrimonial = table.Column<string>(type: "nvarchar(64)", maxLength: 64, nullable: false),
                    Localizacao = table.Column<string>(type: "nvarchar(120)", maxLength: 120, nullable: true),
                    EstadoConservacao = table.Column<string>(type: "nvarchar(80)", maxLength: 80, nullable: true),
                    Status = table.Column<int>(type: "int", nullable: false),
                    DataCadastroUtc = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Exemplares", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Exemplares_Livros_LivroId",
                        column: x => x.LivroId,
                        principalTable: "Livros",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "LeitorAccounts",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    UsuarioId = table.Column<int>(type: "int", nullable: false),
                    EmailNormalized = table.Column<string>(type: "nvarchar(254)", maxLength: 254, nullable: false),
                    PasswordHash = table.Column<string>(type: "nvarchar(512)", maxLength: 512, nullable: false),
                    IsActive = table.Column<bool>(type: "bit", nullable: false),
                    CreatedAtUtc = table.Column<DateTime>(type: "datetime2", nullable: false),
                    LastLoginAtUtc = table.Column<DateTime>(type: "datetime2", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_LeitorAccounts", x => x.Id);
                    table.ForeignKey(
                        name: "FK_LeitorAccounts_Usuarios_UsuarioId",
                        column: x => x.UsuarioId,
                        principalTable: "Usuarios",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "RenovacoesEmprestimo",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    EmprestimoId = table.Column<int>(type: "int", nullable: false),
                    DataRenovacaoUtc = table.Column<DateTime>(type: "datetime2", nullable: false),
                    DataPrevistaAnterior = table.Column<DateTime>(type: "datetime2", nullable: false),
                    NovaDataPrevista = table.Column<DateTime>(type: "datetime2", nullable: false),
                    RealizadoPor = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_RenovacoesEmprestimo", x => x.Id);
                    table.ForeignKey(
                        name: "FK_RenovacoesEmprestimo_Emprestimos_EmprestimoId",
                        column: x => x.EmprestimoId,
                        principalTable: "Emprestimos",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "LivroCategorias",
                columns: table => new
                {
                    LivroId = table.Column<int>(type: "int", nullable: false),
                    CategoriaId = table.Column<int>(type: "int", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_LivroCategorias", x => new { x.LivroId, x.CategoriaId });
                    table.ForeignKey(
                        name: "FK_LivroCategorias_Categorias_CategoriaId",
                        column: x => x.CategoriaId,
                        principalTable: "Categorias",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_LivroCategorias_Livros_LivroId",
                        column: x => x.LivroId,
                        principalTable: "Livros",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "Reservas",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    LivroId = table.Column<int>(type: "int", nullable: false),
                    UsuarioId = table.Column<int>(type: "int", nullable: false),
                    ExemplarId = table.Column<int>(type: "int", nullable: true),
                    Status = table.Column<int>(type: "int", nullable: false),
                    DataCriacaoUtc = table.Column<DateTime>(type: "datetime2", nullable: false),
                    DataDisponibilizacaoUtc = table.Column<DateTime>(type: "datetime2", nullable: true),
                    DataExpiracaoRetiradaUtc = table.Column<DateTime>(type: "datetime2", nullable: true),
                    DataConclusaoUtc = table.Column<DateTime>(type: "datetime2", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Reservas", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Reservas_Exemplares_ExemplarId",
                        column: x => x.ExemplarId,
                        principalTable: "Exemplares",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_Reservas_Livros_LivroId",
                        column: x => x.LivroId,
                        principalTable: "Livros",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_Reservas_Usuarios_UsuarioId",
                        column: x => x.UsuarioId,
                        principalTable: "Usuarios",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.Sql(@"
INSERT INTO [Exemplares] ([LivroId], [CodigoPatrimonial], [Status], [DataCadastroUtc])
SELECT
    l.[Id],
    CONCAT('EX-', RIGHT('000000' + CAST(l.[Id] AS nvarchar(10)), 6), '-01'),
    CASE WHEN l.[Disponivel] = 1 THEN 0 ELSE 1 END,
    GETUTCDATE()
FROM [Livros] l
WHERE NOT EXISTS (
    SELECT 1 FROM [Exemplares] ex WHERE ex.[LivroId] = l.[Id]
);

UPDATE e
SET e.[ExemplarId] = ex.[Id]
FROM [Emprestimos] e
INNER JOIN (
    SELECT [LivroId], MIN([Id]) AS [Id]
    FROM [Exemplares]
    GROUP BY [LivroId]
) ex ON ex.[LivroId] = e.[LivroId]
WHERE e.[ExemplarId] IS NULL;
");

            migrationBuilder.CreateIndex(
                name: "UX_Livros_Isbn10",
                table: "Livros",
                column: "Isbn10",
                unique: true,
                filter: "[Isbn10] IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "UX_Livros_Isbn13",
                table: "Livros",
                column: "Isbn13",
                unique: true,
                filter: "[Isbn13] IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "IX_Emprestimos_ExemplarId",
                table: "Emprestimos",
                column: "ExemplarId");

            migrationBuilder.CreateIndex(
                name: "UX_Emprestimos_ExemplarId_Ativo",
                table: "Emprestimos",
                column: "ExemplarId",
                unique: true,
                filter: "[DataDevolucao] IS NULL AND [ExemplarId] IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "IX_AuditLogs_Entity",
                table: "AuditLogs",
                columns: new[] { "EntityName", "EntityId" });

            migrationBuilder.CreateIndex(
                name: "IX_AuditLogs_OccurredAtUtc",
                table: "AuditLogs",
                column: "OccurredAtUtc");

            migrationBuilder.CreateIndex(
                name: "IX_AuditLogs_OperationType",
                table: "AuditLogs",
                column: "OperationType");

            migrationBuilder.CreateIndex(
                name: "UX_Categorias_NomeNormalizado",
                table: "Categorias",
                column: "NomeNormalizado",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Exemplares_LivroId_Status",
                table: "Exemplares",
                columns: new[] { "LivroId", "Status" });

            migrationBuilder.CreateIndex(
                name: "UX_Exemplares_CodigoPatrimonial",
                table: "Exemplares",
                column: "CodigoPatrimonial",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "UX_LeitorAccounts_EmailNormalized",
                table: "LeitorAccounts",
                column: "EmailNormalized",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "UX_LeitorAccounts_UsuarioId",
                table: "LeitorAccounts",
                column: "UsuarioId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_LivroCategorias_CategoriaId",
                table: "LivroCategorias",
                column: "CategoriaId");

            migrationBuilder.CreateIndex(
                name: "IX_RenovacoesEmprestimo_EmprestimoId",
                table: "RenovacoesEmprestimo",
                column: "EmprestimoId");

            migrationBuilder.CreateIndex(
                name: "IX_Reservas_Fila",
                table: "Reservas",
                columns: new[] { "LivroId", "Status", "DataCriacaoUtc", "Id" });

            migrationBuilder.CreateIndex(
                name: "IX_Reservas_UsuarioId",
                table: "Reservas",
                column: "UsuarioId");

            migrationBuilder.CreateIndex(
                name: "UX_Reservas_Exemplar_Reservado",
                table: "Reservas",
                column: "ExemplarId",
                unique: true,
                filter: "[ExemplarId] IS NOT NULL AND [Status] = 1");

            migrationBuilder.CreateIndex(
                name: "UX_Reservas_Livro_Usuario_Ativa",
                table: "Reservas",
                columns: new[] { "LivroId", "UsuarioId" },
                unique: true,
                filter: "[Status] IN (0, 1)");

            migrationBuilder.AddForeignKey(
                name: "FK_Emprestimos_Exemplares_ExemplarId",
                table: "Emprestimos",
                column: "ExemplarId",
                principalTable: "Exemplares",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Emprestimos_Exemplares_ExemplarId",
                table: "Emprestimos");

            migrationBuilder.DropTable(
                name: "AuditLogs");

            migrationBuilder.DropTable(
                name: "LeitorAccounts");

            migrationBuilder.DropTable(
                name: "LivroCategorias");

            migrationBuilder.DropTable(
                name: "RenovacoesEmprestimo");

            migrationBuilder.DropTable(
                name: "Reservas");

            migrationBuilder.DropTable(
                name: "Categorias");

            migrationBuilder.DropTable(
                name: "Exemplares");

            migrationBuilder.DropIndex(
                name: "UX_Livros_Isbn10",
                table: "Livros");

            migrationBuilder.DropIndex(
                name: "UX_Livros_Isbn13",
                table: "Livros");

            migrationBuilder.DropIndex(
                name: "IX_Emprestimos_ExemplarId",
                table: "Emprestimos");

            migrationBuilder.DropIndex(
                name: "UX_Emprestimos_ExemplarId_Ativo",
                table: "Emprestimos");

            migrationBuilder.DropColumn(
                name: "CapaUrl",
                table: "Livros");

            migrationBuilder.DropColumn(
                name: "DataCadastroUtc",
                table: "Livros");

            migrationBuilder.DropColumn(
                name: "Idioma",
                table: "Livros");

            migrationBuilder.DropColumn(
                name: "Isbn10",
                table: "Livros");

            migrationBuilder.DropColumn(
                name: "Isbn13",
                table: "Livros");

            migrationBuilder.DropColumn(
                name: "Sinopse",
                table: "Livros");

            migrationBuilder.DropColumn(
                name: "Subtitulo",
                table: "Livros");

            migrationBuilder.DropColumn(
                name: "ExemplarId",
                table: "Emprestimos");

            migrationBuilder.DropColumn(
                name: "QuantidadeRenovacoes",
                table: "Emprestimos");

            migrationBuilder.CreateIndex(
                name: "UX_Emprestimos_LivroId_Ativo",
                table: "Emprestimos",
                column: "LivroId",
                unique: true,
                filter: "[DataDevolucao] IS NULL");
        }
    }
}
