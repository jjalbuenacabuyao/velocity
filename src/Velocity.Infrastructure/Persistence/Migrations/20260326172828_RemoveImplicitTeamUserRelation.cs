using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Velocity.Infrastructure.Persistence.Migrations
{
    [DbContext(typeof(DataContext))]
    [Migration("20260326172828_RemoveImplicitTeamUserRelation")]
    public partial class RemoveImplicitTeamUserRelation : Migration
    {
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                ALTER TABLE "Users"
                DROP CONSTRAINT IF EXISTS "FK_Users_Teams_TeamId";
                """);

            migrationBuilder.Sql("""
                DROP INDEX IF EXISTS "IX_Users_TeamId";
                """);

            migrationBuilder.Sql("""
                ALTER TABLE "Users"
                DROP COLUMN IF EXISTS "TeamId";
                """);
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                ALTER TABLE "Users"
                ADD COLUMN IF NOT EXISTS "TeamId" integer;
                """);

            migrationBuilder.Sql("""
                CREATE INDEX IF NOT EXISTS "IX_Users_TeamId" ON "Users" ("TeamId");
                """);

            migrationBuilder.Sql("""
                DO $$
                BEGIN
                    IF NOT EXISTS (
                        SELECT 1
                        FROM pg_constraint
                        WHERE conname = 'FK_Users_Teams_TeamId'
                    ) THEN
                        ALTER TABLE "Users"
                        ADD CONSTRAINT "FK_Users_Teams_TeamId"
                        FOREIGN KEY ("TeamId") REFERENCES "Teams" ("Id");
                    END IF;
                END
                $$;
                """);
        }
    }
}
