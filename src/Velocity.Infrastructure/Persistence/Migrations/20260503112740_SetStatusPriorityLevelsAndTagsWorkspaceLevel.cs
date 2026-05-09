using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Velocity.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class SetStatusPriorityLevelsAndTagsWorkspaceLevel : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "ProjectCode",
                table: "Projects");

            migrationBuilder.AddColumn<string>(
                name: "TeamCode",
                table: "Teams",
                type: "text",
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<int>(
                name: "TeamId",
                table: "Issues",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.CreateIndex(
                name: "IX_Issues_TeamId",
                table: "Issues",
                column: "TeamId");

            migrationBuilder.AddForeignKey(
                name: "FK_Issues_Teams_TeamId",
                table: "Issues",
                column: "TeamId",
                principalTable: "Teams",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Issues_Teams_TeamId",
                table: "Issues");

            migrationBuilder.DropIndex(
                name: "IX_Issues_TeamId",
                table: "Issues");

            migrationBuilder.DropColumn(
                name: "TeamCode",
                table: "Teams");

            migrationBuilder.DropColumn(
                name: "TeamId",
                table: "Issues");

            migrationBuilder.AddColumn<string>(
                name: "ProjectCode",
                table: "Projects",
                type: "text",
                nullable: false,
                defaultValue: "");
        }
    }
}
