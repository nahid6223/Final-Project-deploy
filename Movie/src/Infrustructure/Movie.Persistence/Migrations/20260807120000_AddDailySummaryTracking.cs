using System;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Movie.Persistence.Contexts;

#nullable disable

namespace Movie.Persistence.Migrations
{
    // Hand-authored migration (the running app + VS hold bin/ locks, so `dotnet ef migrations add`
    // can't build here — see repo convention). The [Migration] attribute makes it discoverable for
    // `database update`; the model snapshot is updated alongside so future scaffolds diff correctly.
    /// <inheritdoc />
    [DbContext(typeof(AppDbContext))]
    [Migration("20260807120000_AddDailySummaryTracking")]
    public partial class AddDailySummaryTracking : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Stamped on each successful password login — enables an exact "logins today" admin metric
            // (the app has no separate login-event log).
            migrationBuilder.AddColumn<DateTime>(
                name: "LastLoginAt",
                table: "AspNetUsers",
                type: "datetime2",
                nullable: true);

            // Stamped when a paid subscription is activated via Stripe checkout — enables an exact
            // "subscriptions purchased today" metric (distinct from the SubscriptionExpiresAt renewal date).
            migrationBuilder.AddColumn<DateTime>(
                name: "SubscriptionStartedAt",
                table: "AspNetUsers",
                type: "datetime2",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(name: "LastLoginAt", table: "AspNetUsers");
            migrationBuilder.DropColumn(name: "SubscriptionStartedAt", table: "AspNetUsers");
        }
    }
}
