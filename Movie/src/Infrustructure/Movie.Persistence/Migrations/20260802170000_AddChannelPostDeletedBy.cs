using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Movie.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddChannelPostDeletedBy : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "DeletedByUserId",
                table: "ChannelPosts",
                type: "uniqueidentifier",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_ChannelPosts_DeletedByUserId",
                table: "ChannelPosts",
                column: "DeletedByUserId");

            migrationBuilder.AddForeignKey(
                name: "FK_ChannelPosts_AspNetUsers_DeletedByUserId",
                table: "ChannelPosts",
                column: "DeletedByUserId",
                principalTable: "AspNetUsers",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(name: "FK_ChannelPosts_AspNetUsers_DeletedByUserId", table: "ChannelPosts");
            migrationBuilder.DropIndex(name: "IX_ChannelPosts_DeletedByUserId", table: "ChannelPosts");
            migrationBuilder.DropColumn(name: "DeletedByUserId", table: "ChannelPosts");
        }
    }
}
