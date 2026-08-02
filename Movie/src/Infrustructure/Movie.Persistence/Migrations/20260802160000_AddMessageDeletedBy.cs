using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Movie.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddMessageDeletedBy : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "DeletedByUserId",
                table: "GroupMessages",
                type: "uniqueidentifier",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_GroupMessages_DeletedByUserId",
                table: "GroupMessages",
                column: "DeletedByUserId");

            migrationBuilder.AddForeignKey(
                name: "FK_GroupMessages_AspNetUsers_DeletedByUserId",
                table: "GroupMessages",
                column: "DeletedByUserId",
                principalTable: "AspNetUsers",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(name: "FK_GroupMessages_AspNetUsers_DeletedByUserId", table: "GroupMessages");
            migrationBuilder.DropIndex(name: "IX_GroupMessages_DeletedByUserId", table: "GroupMessages");
            migrationBuilder.DropColumn(name: "DeletedByUserId", table: "GroupMessages");
        }
    }
}
