using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Movie.Persistence.Contexts;

#nullable disable

namespace Movie.Persistence.Migrations
{
    // Hand-authored (the running app + VS hold bin/ locks, so `dotnet ef migrations add` can't
    // build here). Adds the billing-cadence column populated by the Stripe webhook.
    /// <inheritdoc />
    [DbContext(typeof(AppDbContext))]
    [Migration("20260807130000_AddSubscriptionInterval")]
    public partial class AddSubscriptionInterval : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "SubscriptionInterval",
                table: "AspNetUsers",
                type: "nvarchar(max)",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(name: "SubscriptionInterval", table: "AspNetUsers");
        }
    }
}
