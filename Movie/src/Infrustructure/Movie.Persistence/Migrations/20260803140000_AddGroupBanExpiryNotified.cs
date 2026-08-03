using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Movie.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddGroupBanExpiryNotified : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "ExpiryNotified",
                table: "GroupBans",
                type: "bit",
                nullable: false,
                defaultValue: false);

            // Don't retroactively announce bans that were already over when this shipped —
            // only future natural expiries should notify. (No-op if there are no bans yet.)
            migrationBuilder.Sql(
                "UPDATE [GroupBans] SET [ExpiryNotified] = 1 WHERE [LiftedEarly] = 1 OR [BannedUntil] <= SYSUTCDATETIME();");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(name: "ExpiryNotified", table: "GroupBans");
        }
    }
}
