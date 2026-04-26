using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Velocity.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddSprintWorkspaceRelation : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "WorkspaceId",
                table: "Sprints",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.CreateIndex(
                name: "IX_Sprints_WorkspaceId",
                table: "Sprints",
                column: "WorkspaceId");

            migrationBuilder.AddForeignKey(
                name: "FK_Sprints_Workspaces_WorkspaceId",
                table: "Sprints",
                column: "WorkspaceId",
                principalTable: "Workspaces",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Sprints_Workspaces_WorkspaceId",
                table: "Sprints");

            migrationBuilder.DropIndex(
                name: "IX_Sprints_WorkspaceId",
                table: "Sprints");

            migrationBuilder.DropColumn(
                name: "WorkspaceId",
                table: "Sprints");
        }
    }
}
