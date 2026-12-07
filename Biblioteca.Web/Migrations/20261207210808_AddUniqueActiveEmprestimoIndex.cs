using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Biblioteca.Web.Migrations
{
    /// <inheritdoc />
    public partial class AddUniqueActiveEmprestimoIndex : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateIndex(
                name: "UX_Emprestimos_LivroId_Ativo",
                table: "Emprestimos",
                column: "LivroId",
                unique: true,
                filter: "[DataDevolucao] IS NULL");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "UX_Emprestimos_LivroId_Ativo",
                table: "Emprestimos");
        }
    }
}
