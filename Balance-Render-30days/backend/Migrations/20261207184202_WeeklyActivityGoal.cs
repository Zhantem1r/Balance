using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Balance.Api.Migrations
{
    /// <inheritdoc />
    public partial class WeeklyActivityGoal : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "WeeklyActivityGoal",
                table: "Profiles",
                type: "integer",
                nullable: false,
                defaultValue: 0);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "WeeklyActivityGoal",
                table: "Profiles");
        }
    }
}
