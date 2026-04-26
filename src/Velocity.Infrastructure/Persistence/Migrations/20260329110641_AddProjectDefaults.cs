using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Velocity.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddProjectDefaults : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "DefaultPriorityLevelId",
                table: "Projects",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "DefaultStatusId",
                table: "Projects",
                type: "integer",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Projects_DefaultPriorityLevelId",
                table: "Projects",
                column: "DefaultPriorityLevelId");

            migrationBuilder.CreateIndex(
                name: "IX_Projects_DefaultStatusId",
                table: "Projects",
                column: "DefaultStatusId");

            migrationBuilder.AddForeignKey(
                name: "FK_Projects_PriorityLevels_DefaultPriorityLevelId",
                table: "Projects",
                column: "DefaultPriorityLevelId",
                principalTable: "PriorityLevels",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);

            migrationBuilder.AddForeignKey(
                name: "FK_Projects_Statuses_DefaultStatusId",
                table: "Projects",
                column: "DefaultStatusId",
                principalTable: "Statuses",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Projects_PriorityLevels_DefaultPriorityLevelId",
                table: "Projects");

            migrationBuilder.DropForeignKey(
                name: "FK_Projects_Statuses_DefaultStatusId",
                table: "Projects");

            migrationBuilder.DropIndex(
                name: "IX_Projects_DefaultPriorityLevelId",
                table: "Projects");

            migrationBuilder.DropIndex(
                name: "IX_Projects_DefaultStatusId",
                table: "Projects");

            migrationBuilder.DropColumn(
                name: "DefaultPriorityLevelId",
                table: "Projects");

            migrationBuilder.DropColumn(
                name: "DefaultStatusId",
                table: "Projects");
        }
    }
}
