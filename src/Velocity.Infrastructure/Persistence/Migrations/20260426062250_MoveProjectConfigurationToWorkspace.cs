using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Velocity.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class MoveProjectConfigurationToWorkspace : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_PriorityLevels_Projects_ProjectId",
                table: "PriorityLevels");

            migrationBuilder.DropForeignKey(
                name: "FK_Projects_PriorityLevels_DefaultPriorityLevelId",
                table: "Projects");

            migrationBuilder.DropForeignKey(
                name: "FK_Projects_Statuses_DefaultStatusId",
                table: "Projects");

            migrationBuilder.DropForeignKey(
                name: "FK_Statuses_Projects_ProjectId",
                table: "Statuses");

            migrationBuilder.DropForeignKey(
                name: "FK_Tags_Projects_ProjectId",
                table: "Tags");

            migrationBuilder.RenameColumn(
                name: "ProjectId",
                table: "Tags",
                newName: "WorkspaceId");

            migrationBuilder.RenameIndex(
                name: "IX_Tags_ProjectId",
                table: "Tags",
                newName: "IX_Tags_WorkspaceId");

            migrationBuilder.RenameColumn(
                name: "ProjectId",
                table: "Statuses",
                newName: "WorkspaceId");

            migrationBuilder.RenameIndex(
                name: "IX_Statuses_ProjectId",
                table: "Statuses",
                newName: "IX_Statuses_WorkspaceId");

            migrationBuilder.RenameColumn(
                name: "ProjectId",
                table: "PriorityLevels",
                newName: "WorkspaceId");

            migrationBuilder.RenameIndex(
                name: "IX_PriorityLevels_ProjectId",
                table: "PriorityLevels",
                newName: "IX_PriorityLevels_WorkspaceId");

            migrationBuilder.AddColumn<int>(
                name: "DefaultPriorityLevelId",
                table: "Workspaces",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "DefaultStatusId",
                table: "Workspaces",
                type: "integer",
                nullable: true);

            migrationBuilder.Sql("""
                UPDATE "Tags" AS t
                SET "WorkspaceId" = p."WorkspaceId"
                FROM "Projects" AS p
                WHERE t."WorkspaceId" = p."Id";
                """);

            migrationBuilder.Sql("""
                UPDATE "Statuses" AS s
                SET "WorkspaceId" = p."WorkspaceId"
                FROM "Projects" AS p
                WHERE s."WorkspaceId" = p."Id";
                """);

            migrationBuilder.Sql("""
                UPDATE "PriorityLevels" AS pl
                SET "WorkspaceId" = p."WorkspaceId"
                FROM "Projects" AS p
                WHERE pl."WorkspaceId" = p."Id";
                """);

            migrationBuilder.Sql("""
                UPDATE "Workspaces" AS w
                SET "DefaultStatusId" = defaults."DefaultStatusId"
                FROM (
                    SELECT DISTINCT ON (p."WorkspaceId") p."WorkspaceId", p."DefaultStatusId"
                    FROM "Projects" AS p
                    WHERE p."DefaultStatusId" IS NOT NULL
                    ORDER BY p."WorkspaceId", p."Id"
                ) AS defaults
                WHERE w."Id" = defaults."WorkspaceId";
                """);

            migrationBuilder.Sql("""
                UPDATE "Workspaces" AS w
                SET "DefaultPriorityLevelId" = defaults."DefaultPriorityLevelId"
                FROM (
                    SELECT DISTINCT ON (p."WorkspaceId") p."WorkspaceId", p."DefaultPriorityLevelId"
                    FROM "Projects" AS p
                    WHERE p."DefaultPriorityLevelId" IS NOT NULL
                    ORDER BY p."WorkspaceId", p."Id"
                ) AS defaults
                WHERE w."Id" = defaults."WorkspaceId";
                """);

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

            migrationBuilder.CreateIndex(
                name: "IX_Workspaces_DefaultPriorityLevelId",
                table: "Workspaces",
                column: "DefaultPriorityLevelId");

            migrationBuilder.CreateIndex(
                name: "IX_Workspaces_DefaultStatusId",
                table: "Workspaces",
                column: "DefaultStatusId");

            migrationBuilder.AddForeignKey(
                name: "FK_PriorityLevels_Workspaces_WorkspaceId",
                table: "PriorityLevels",
                column: "WorkspaceId",
                principalTable: "Workspaces",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "FK_Statuses_Workspaces_WorkspaceId",
                table: "Statuses",
                column: "WorkspaceId",
                principalTable: "Workspaces",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "FK_Tags_Workspaces_WorkspaceId",
                table: "Tags",
                column: "WorkspaceId",
                principalTable: "Workspaces",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "FK_Workspaces_PriorityLevels_DefaultPriorityLevelId",
                table: "Workspaces",
                column: "DefaultPriorityLevelId",
                principalTable: "PriorityLevels",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);

            migrationBuilder.AddForeignKey(
                name: "FK_Workspaces_Statuses_DefaultStatusId",
                table: "Workspaces",
                column: "DefaultStatusId",
                principalTable: "Statuses",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_PriorityLevels_Workspaces_WorkspaceId",
                table: "PriorityLevels");

            migrationBuilder.DropForeignKey(
                name: "FK_Statuses_Workspaces_WorkspaceId",
                table: "Statuses");

            migrationBuilder.DropForeignKey(
                name: "FK_Tags_Workspaces_WorkspaceId",
                table: "Tags");

            migrationBuilder.DropForeignKey(
                name: "FK_Workspaces_PriorityLevels_DefaultPriorityLevelId",
                table: "Workspaces");

            migrationBuilder.DropForeignKey(
                name: "FK_Workspaces_Statuses_DefaultStatusId",
                table: "Workspaces");

            migrationBuilder.RenameColumn(
                name: "WorkspaceId",
                table: "Tags",
                newName: "ProjectId");

            migrationBuilder.RenameIndex(
                name: "IX_Tags_WorkspaceId",
                table: "Tags",
                newName: "IX_Tags_ProjectId");

            migrationBuilder.RenameColumn(
                name: "WorkspaceId",
                table: "Statuses",
                newName: "ProjectId");

            migrationBuilder.RenameIndex(
                name: "IX_Statuses_WorkspaceId",
                table: "Statuses",
                newName: "IX_Statuses_ProjectId");

            migrationBuilder.RenameColumn(
                name: "WorkspaceId",
                table: "PriorityLevels",
                newName: "ProjectId");

            migrationBuilder.RenameIndex(
                name: "IX_PriorityLevels_WorkspaceId",
                table: "PriorityLevels",
                newName: "IX_PriorityLevels_ProjectId");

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

            migrationBuilder.Sql("""
                UPDATE "Tags" AS t
                SET "ProjectId" = first_projects."Id"
                FROM (
                    SELECT DISTINCT ON (p."WorkspaceId") p."WorkspaceId", p."Id"
                    FROM "Projects" AS p
                    ORDER BY p."WorkspaceId", p."Id"
                ) AS first_projects
                WHERE t."ProjectId" = first_projects."WorkspaceId";
                """);

            migrationBuilder.Sql("""
                UPDATE "Statuses" AS s
                SET "ProjectId" = first_projects."Id"
                FROM (
                    SELECT DISTINCT ON (p."WorkspaceId") p."WorkspaceId", p."Id"
                    FROM "Projects" AS p
                    ORDER BY p."WorkspaceId", p."Id"
                ) AS first_projects
                WHERE s."ProjectId" = first_projects."WorkspaceId";
                """);

            migrationBuilder.Sql("""
                UPDATE "PriorityLevels" AS pl
                SET "ProjectId" = first_projects."Id"
                FROM (
                    SELECT DISTINCT ON (p."WorkspaceId") p."WorkspaceId", p."Id"
                    FROM "Projects" AS p
                    ORDER BY p."WorkspaceId", p."Id"
                ) AS first_projects
                WHERE pl."ProjectId" = first_projects."WorkspaceId";
                """);

            migrationBuilder.Sql("""
                UPDATE "Projects" AS p
                SET
                    "DefaultStatusId" = w."DefaultStatusId",
                    "DefaultPriorityLevelId" = w."DefaultPriorityLevelId"
                FROM "Workspaces" AS w
                WHERE p."WorkspaceId" = w."Id";
                """);

            migrationBuilder.CreateIndex(
                name: "IX_Projects_DefaultPriorityLevelId",
                table: "Projects",
                column: "DefaultPriorityLevelId");

            migrationBuilder.CreateIndex(
                name: "IX_Projects_DefaultStatusId",
                table: "Projects",
                column: "DefaultStatusId");

            migrationBuilder.DropIndex(
                name: "IX_Workspaces_DefaultPriorityLevelId",
                table: "Workspaces");

            migrationBuilder.DropIndex(
                name: "IX_Workspaces_DefaultStatusId",
                table: "Workspaces");

            migrationBuilder.DropColumn(
                name: "DefaultPriorityLevelId",
                table: "Workspaces");

            migrationBuilder.DropColumn(
                name: "DefaultStatusId",
                table: "Workspaces");

            migrationBuilder.AddForeignKey(
                name: "FK_PriorityLevels_Projects_ProjectId",
                table: "PriorityLevels",
                column: "ProjectId",
                principalTable: "Projects",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);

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

            migrationBuilder.AddForeignKey(
                name: "FK_Statuses_Projects_ProjectId",
                table: "Statuses",
                column: "ProjectId",
                principalTable: "Projects",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "FK_Tags_Projects_ProjectId",
                table: "Tags",
                column: "ProjectId",
                principalTable: "Projects",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }
    }
}
