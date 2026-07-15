using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Movie.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddUniqueIndexes : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_WeeklyMovieVotes_UserId",
                table: "WeeklyMovieVotes");

            migrationBuilder.DropIndex(
                name: "IX_WatchHistories_UserId",
                table: "WatchHistories");

            migrationBuilder.DropIndex(
                name: "IX_DuelVotes_DuelId",
                table: "DuelVotes");

            migrationBuilder.CreateIndex(
                name: "IX_WeeklyMovieVotes_UserId_WeekStartDate",
                table: "WeeklyMovieVotes",
                columns: new[] { "UserId", "WeekStartDate" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_WatchHistories_UserId_EpisodeId",
                table: "WatchHistories",
                columns: new[] { "UserId", "EpisodeId" },
                unique: true,
                filter: "[EpisodeId] IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "IX_WatchHistories_UserId_FilmId",
                table: "WatchHistories",
                columns: new[] { "UserId", "FilmId" },
                unique: true,
                filter: "[FilmId] IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "IX_DuelVotes_DuelId_UserId",
                table: "DuelVotes",
                columns: new[] { "DuelId", "UserId" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_WeeklyMovieVotes_UserId_WeekStartDate",
                table: "WeeklyMovieVotes");

            migrationBuilder.DropIndex(
                name: "IX_WatchHistories_UserId_EpisodeId",
                table: "WatchHistories");

            migrationBuilder.DropIndex(
                name: "IX_WatchHistories_UserId_FilmId",
                table: "WatchHistories");

            migrationBuilder.DropIndex(
                name: "IX_DuelVotes_DuelId_UserId",
                table: "DuelVotes");

            migrationBuilder.CreateIndex(
                name: "IX_WeeklyMovieVotes_UserId",
                table: "WeeklyMovieVotes",
                column: "UserId");

            migrationBuilder.CreateIndex(
                name: "IX_WatchHistories_UserId",
                table: "WatchHistories",
                column: "UserId");

            migrationBuilder.CreateIndex(
                name: "IX_DuelVotes_DuelId",
                table: "DuelVotes",
                column: "DuelId");
        }
    }
}
