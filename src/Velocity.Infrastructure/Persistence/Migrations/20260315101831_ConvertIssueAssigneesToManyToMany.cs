using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Velocity.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class ConvertIssueAssigneesToManyToMany : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "IssueAssignees",
                columns: table => new
                {
                    IssueId = table.Column<int>(type: "integer", nullable: false),
                    UserId = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_IssueAssignees", x => new { x.IssueId, x.UserId });
                    table.ForeignKey(
                        name: "FK_IssueAssignees_Issues_IssueId",
                        column: x => x.IssueId,
                        principalTable: "Issues",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_IssueAssignees_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.Sql(
                """
                INSERT INTO "IssueAssignees" ("IssueId", "UserId")
                SELECT "IssueId", "Id"
                FROM "Users"
                WHERE "IssueId" IS NOT NULL;
                """
            );

            migrationBuilder.DropForeignKey(
                name: "FK_Users_Issues_IssueId",
                table: "Users");

            migrationBuilder.DropIndex(
                name: "IX_Users_IssueId",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "IssueId",
                table: "Users");

            migrationBuilder.CreateIndex(
                name: "IX_IssueAssignees_UserId",
                table: "IssueAssignees",
                column: "UserId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "IssueAssignees");

            migrationBuilder.AddColumn<int>(
                name: "IssueId",
                table: "Users",
                type: "integer",
                nullable: true);

            migrationBuilder.Sql(
                """
                UPDATE "Users" AS u
                SET "IssueId" = ia."IssueId"
                FROM (
                    SELECT DISTINCT ON ("UserId") "UserId", "IssueId"
                    FROM "IssueAssignees"
                    ORDER BY "UserId", "IssueId"
                ) AS ia
                WHERE u."Id" = ia."UserId";
                """
            );

            migrationBuilder.CreateIndex(
                name: "IX_Users_IssueId",
                table: "Users",
                column: "IssueId");

            migrationBuilder.AddForeignKey(
                name: "FK_Users_Issues_IssueId",
                table: "Users",
                column: "IssueId",
                principalTable: "Issues",
                principalColumn: "Id");
        }
    }
}
