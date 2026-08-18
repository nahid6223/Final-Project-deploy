using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Movie.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddWatchRooms : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "WatchRooms",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    RoomCode = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: false),
                    Name = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                    FilmId = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    EpisodeId = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    CreatedByUserId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    MaxSeats = table.Column<int>(type: "int", nullable: false),
                    LastActivityAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    IsActive = table.Column<bool>(type: "bit", nullable: false),
                    CurrentPlaybackPositionSeconds = table.Column<double>(type: "float", nullable: false),
                    IsPlaying = table.Column<bool>(type: "bit", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    IsDeleted = table.Column<bool>(type: "bit", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_WatchRooms", x => x.Id);
                    table.CheckConstraint("CK_WatchRoom_ExactlyOneContent", "([FilmId] IS NOT NULL AND [EpisodeId] IS NULL) OR ([FilmId] IS NULL AND [EpisodeId] IS NOT NULL)");
                    table.ForeignKey(
                        name: "FK_WatchRooms_AspNetUsers_CreatedByUserId",
                        column: x => x.CreatedByUserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_WatchRooms_Episodes_EpisodeId",
                        column: x => x.EpisodeId,
                        principalTable: "Episodes",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_WatchRooms_Films_FilmId",
                        column: x => x.FilmId,
                        principalTable: "Films",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "WatchRoomParticipants",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    WatchRoomId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    UserId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    SeatNumber = table.Column<int>(type: "int", nullable: false),
                    JoinedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    IsConnected = table.Column<bool>(type: "bit", nullable: false),
                    ConnectionId = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    IsDeleted = table.Column<bool>(type: "bit", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_WatchRoomParticipants", x => x.Id);
                    table.ForeignKey(
                        name: "FK_WatchRoomParticipants_AspNetUsers_UserId",
                        column: x => x.UserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_WatchRoomParticipants_WatchRooms_WatchRoomId",
                        column: x => x.WatchRoomId,
                        principalTable: "WatchRooms",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_WatchRoomParticipants_UserId",
                table: "WatchRoomParticipants",
                column: "UserId");

            migrationBuilder.CreateIndex(
                name: "IX_WatchRoomParticipants_WatchRoomId_SeatNumber",
                table: "WatchRoomParticipants",
                columns: new[] { "WatchRoomId", "SeatNumber" },
                unique: true,
                filter: "[IsConnected] = 1");

            migrationBuilder.CreateIndex(
                name: "IX_WatchRoomParticipants_WatchRoomId_UserId",
                table: "WatchRoomParticipants",
                columns: new[] { "WatchRoomId", "UserId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_WatchRooms_CreatedByUserId",
                table: "WatchRooms",
                column: "CreatedByUserId");

            migrationBuilder.CreateIndex(
                name: "IX_WatchRooms_EpisodeId",
                table: "WatchRooms",
                column: "EpisodeId");

            migrationBuilder.CreateIndex(
                name: "IX_WatchRooms_FilmId",
                table: "WatchRooms",
                column: "FilmId");

            migrationBuilder.CreateIndex(
                name: "IX_WatchRooms_IsActive_LastActivityAt",
                table: "WatchRooms",
                columns: new[] { "IsActive", "LastActivityAt" });

            migrationBuilder.CreateIndex(
                name: "IX_WatchRooms_RoomCode",
                table: "WatchRooms",
                column: "RoomCode",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "WatchRoomParticipants");

            migrationBuilder.DropTable(
                name: "WatchRooms");
        }
    }
}
