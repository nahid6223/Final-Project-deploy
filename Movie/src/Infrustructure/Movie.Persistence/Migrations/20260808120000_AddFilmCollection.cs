using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Movie.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddFilmCollection : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // TMDB "belongs_to_collection" backfill target. Both nullable: standalone films
            // (and hand-entered rows) leave them null. In-series order is derived from
            // ReleaseDate at query time, so no explicit position column is stored.
            migrationBuilder.AddColumn<int>(
                name: "TmdbCollectionId",
                table: "Films",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "CollectionName",
                table: "Films",
                type: "nvarchar(max)",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "TmdbCollectionId",
                table: "Films");

            migrationBuilder.DropColumn(
                name: "CollectionName",
                table: "Films");
        }
    }
}
