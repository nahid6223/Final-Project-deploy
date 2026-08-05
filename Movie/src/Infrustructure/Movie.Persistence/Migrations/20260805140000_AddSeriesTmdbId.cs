using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Movie.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddSeriesTmdbId : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "TmdbId",
                table: "Series",
                type: "int",
                nullable: true);

            // Filtered unique index: allows many NULLs (hand-entered rows) but keeps a single
            // row per TMDB id, so re-running a bulk import cannot create duplicates.
            migrationBuilder.CreateIndex(
                name: "IX_Series_TmdbId",
                table: "Series",
                column: "TmdbId",
                unique: true,
                filter: "[TmdbId] IS NOT NULL");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Series_TmdbId",
                table: "Series");

            migrationBuilder.DropColumn(
                name: "TmdbId",
                table: "Series");
        }
    }
}
