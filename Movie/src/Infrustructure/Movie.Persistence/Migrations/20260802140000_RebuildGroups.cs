using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Movie.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class RebuildGroups : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // --- Remove the old post/comment/reaction system (child tables first) ---
            // NB: the reaction tables are singular in the DB (PostReaction / CommentReaction),
            // unlike the plural GroupPosts / GroupComments.
            migrationBuilder.DropTable(name: "PostReaction");
            migrationBuilder.DropTable(name: "CommentReaction");
            migrationBuilder.DropTable(name: "GroupComments");
            migrationBuilder.DropTable(name: "GroupPosts");

            // --- Rework the Group entity (owner rename + visibility + invite code) ---
            migrationBuilder.DropForeignKey(
                name: "FK_Groups_AspNetUsers_CreatedByUserId",
                table: "Groups");

            migrationBuilder.RenameColumn(name: "IconUrl", table: "Groups", newName: "AvatarUrl");
            migrationBuilder.RenameColumn(name: "CreatedByUserId", table: "Groups", newName: "OwnerId");
            migrationBuilder.RenameIndex(
                name: "IX_Groups_CreatedByUserId",
                table: "Groups",
                newName: "IX_Groups_OwnerId");

            migrationBuilder.AddColumn<int>(
                name: "Visibility",
                table: "Groups",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<string>(
                name: "InviteCode",
                table: "Groups",
                type: "nvarchar(64)",
                maxLength: 64,
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Groups_InviteCode",
                table: "Groups",
                column: "InviteCode");

            migrationBuilder.AddForeignKey(
                name: "FK_Groups_AspNetUsers_OwnerId",
                table: "Groups",
                column: "OwnerId",
                principalTable: "AspNetUsers",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(name: "FK_Groups_AspNetUsers_OwnerId", table: "Groups");
            migrationBuilder.DropIndex(name: "IX_Groups_InviteCode", table: "Groups");
            migrationBuilder.DropColumn(name: "InviteCode", table: "Groups");
            migrationBuilder.DropColumn(name: "Visibility", table: "Groups");

            migrationBuilder.RenameIndex(name: "IX_Groups_OwnerId", table: "Groups", newName: "IX_Groups_CreatedByUserId");
            migrationBuilder.RenameColumn(name: "OwnerId", table: "Groups", newName: "CreatedByUserId");
            migrationBuilder.RenameColumn(name: "AvatarUrl", table: "Groups", newName: "IconUrl");

            migrationBuilder.AddForeignKey(
                name: "FK_Groups_AspNetUsers_CreatedByUserId",
                table: "Groups",
                column: "CreatedByUserId",
                principalTable: "AspNetUsers",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            // Note: the dropped GroupPosts/GroupComments/reactions tables are not recreated
            // on Down (the old system is gone by design).
        }
    }
}
