using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Movie.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddQuestClaimedAt : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTime>(
                name: "ClaimedAt",
                table: "UserQuestProgresses",
                type: "datetime2",
                nullable: true);

            // Tiered milestones become manual-claim. Every EXISTING progress row predates that change —
            // instant-credit rows were already paid, and baseline rows must never pay out retroactively —
            // so stamp them all claimed (settled) to their completion time. Only tiers reached AFTER this
            // migration, via the new deferred flow, are left ClaimedAt = NULL and therefore claimable.
            migrationBuilder.Sql("UPDATE [UserQuestProgresses] SET [ClaimedAt] = [CompletedAt];");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "ClaimedAt",
                table: "UserQuestProgresses");
        }
    }
}
