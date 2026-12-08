using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Balance.Api.Migrations
{
    /// <inheritdoc />
    public partial class PlanConstraintsAndShoppingSource : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Shopping_UserId",
                table: "Shopping");

            migrationBuilder.AddColumn<int>(
                name: "SourcePlanId",
                table: "Shopping",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "SourceProductId",
                table: "Shopping",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Available",
                table: "MealPlans",
                type: "text",
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<int>(
                name: "MaxMinutes",
                table: "MealPlans",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.CreateIndex(
                name: "IX_Shopping_UserId_SourcePlanId_SourceProductId",
                table: "Shopping",
                columns: new[] { "UserId", "SourcePlanId", "SourceProductId" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Shopping_UserId_SourcePlanId_SourceProductId",
                table: "Shopping");

            migrationBuilder.DropColumn(
                name: "SourcePlanId",
                table: "Shopping");

            migrationBuilder.DropColumn(
                name: "SourceProductId",
                table: "Shopping");

            migrationBuilder.DropColumn(
                name: "Available",
                table: "MealPlans");

            migrationBuilder.DropColumn(
                name: "MaxMinutes",
                table: "MealPlans");

            migrationBuilder.CreateIndex(
                name: "IX_Shopping_UserId",
                table: "Shopping",
                column: "UserId");
        }
    }
}
