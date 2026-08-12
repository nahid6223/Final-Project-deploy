using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Movie.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddFollowStatus : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Status: 0 = Pending (unapproved request to a private profile), 1 = Accepted.
            // A DB default of 1 backfills EVERY pre-existing follow as a real, access-granting
            // follow, and keeps any code path that omits the column inserting as Accepted.
            // The application layer ALWAYS writes Status explicitly (the model deliberately has
            // NO fluent default — a fluent HasDefaultValue would make EF treat the CLR-default
            // "Pending" (0) as unset and persist Accepted instead), so a real pending request is
            // stored as 0; the DB default only ever applies to inserts that omit the column.
            migrationBuilder.AddColumn<int>(
                name: "Status",
                table: "UserFollows",
                type: "int",
                nullable: false,
                defaultValue: 1);

            migrationBuilder.AddColumn<DateTime>(
                name: "RespondedAt",
                table: "UserFollows",
                type: "datetime2",
                nullable: true);

            // Existing follows were already active — stamp their acceptance time to CreatedAt.
            migrationBuilder.Sql("UPDATE [UserFollows] SET [RespondedAt] = [CreatedAt];");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "RespondedAt",
                table: "UserFollows");

            migrationBuilder.DropColumn(
                name: "Status",
                table: "UserFollows");
        }
    }
}
