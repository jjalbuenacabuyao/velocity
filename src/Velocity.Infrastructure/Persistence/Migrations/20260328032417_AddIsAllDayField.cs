using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Velocity.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddIsAllDayField : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "IsAllDay",
                table: "WorkLogs",
                type: "boolean",
                nullable: false,
                defaultValue: false);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "IsAllDay",
                table: "WorkLogs");
        }
    }
}
