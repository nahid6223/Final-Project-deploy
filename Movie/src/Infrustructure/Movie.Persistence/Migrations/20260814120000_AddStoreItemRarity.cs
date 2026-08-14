using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Movie.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddStoreItemRarity : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Cosmetic rarity tier (0=Common..3=Legendary), admin-set. DB default 0 so existing rows
            // (and inserts from an older running binary that doesn't know the column) stay valid.
            migrationBuilder.AddColumn<int>(
                name: "Rarity",
                table: "StoreItems",
                type: "int",
                nullable: false,
                defaultValue: 0);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(name: "Rarity", table: "StoreItems");
        }
    }
}
