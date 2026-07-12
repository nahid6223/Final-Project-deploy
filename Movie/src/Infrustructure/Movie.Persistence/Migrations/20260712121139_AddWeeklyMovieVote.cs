using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Movie.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddWeeklyMovieVote : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_WeeklyMovieResults_Films_WinnerFilmId",
                table: "WeeklyMovieResults");

            migrationBuilder.AddForeignKey(
                name: "FK_WeeklyMovieResults_Films_WinnerFilmId",
                table: "WeeklyMovieResults",
                column: "WinnerFilmId",
                principalTable: "Films",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_WeeklyMovieResults_Films_WinnerFilmId",
                table: "WeeklyMovieResults");

            migrationBuilder.AddForeignKey(
                name: "FK_WeeklyMovieResults_Films_WinnerFilmId",
                table: "WeeklyMovieResults",
                column: "WinnerFilmId",
                principalTable: "Films",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }
    }
}
