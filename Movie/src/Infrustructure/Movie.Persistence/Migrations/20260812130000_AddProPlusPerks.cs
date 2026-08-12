using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Movie.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddProPlusPerks : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Per-user daily AI-assistant usage counter (Standard/Pro capped, Pro Plus unlimited).
            migrationBuilder.AddColumn<int>(
                name: "ChatMessagesToday",
                table: "AspNetUsers",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<DateTime>(
                name: "ChatUsageDate",
                table: "AspNetUsers",
                type: "datetime2",
                nullable: true);

            // Marks store items that are granted by subscription rather than bought with tokens
            // (the exclusive Pro Plus profile frame).
            migrationBuilder.AddColumn<bool>(
                name: "IsSubscriptionExclusive",
                table: "StoreItems",
                type: "bit",
                nullable: false,
                defaultValue: false);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(name: "ChatMessagesToday", table: "AspNetUsers");
            migrationBuilder.DropColumn(name: "ChatUsageDate", table: "AspNetUsers");
            migrationBuilder.DropColumn(name: "IsSubscriptionExclusive", table: "StoreItems");
        }
    }
}
