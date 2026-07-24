using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Movie.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddNotificationPreferences : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "NotifyCountryUnlocked",
                table: "AspNetUsers",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "NotifyDuelResult",
                table: "AspNetUsers",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "NotifyGroupComment",
                table: "AspNetUsers",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "NotifyGroupPost",
                table: "AspNetUsers",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "NotifyStreakLost",
                table: "AspNetUsers",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "NotifyStreakReminder",
                table: "AspNetUsers",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "NotifyWeeklyMovieResult",
                table: "AspNetUsers",
                type: "bit",
                nullable: false,
                defaultValue: false);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "NotifyCountryUnlocked",
                table: "AspNetUsers");

            migrationBuilder.DropColumn(
                name: "NotifyDuelResult",
                table: "AspNetUsers");

            migrationBuilder.DropColumn(
                name: "NotifyGroupComment",
                table: "AspNetUsers");

            migrationBuilder.DropColumn(
                name: "NotifyGroupPost",
                table: "AspNetUsers");

            migrationBuilder.DropColumn(
                name: "NotifyStreakLost",
                table: "AspNetUsers");

            migrationBuilder.DropColumn(
                name: "NotifyStreakReminder",
                table: "AspNetUsers");

            migrationBuilder.DropColumn(
                name: "NotifyWeeklyMovieResult",
                table: "AspNetUsers");
        }
    }
}
