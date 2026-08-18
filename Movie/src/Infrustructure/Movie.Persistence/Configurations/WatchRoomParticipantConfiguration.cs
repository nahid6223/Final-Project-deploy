using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Movie.Domain.Models.Social;

namespace Movie.Persistence.Configurations
{
    public class WatchRoomParticipantConfiguration : IEntityTypeConfiguration<WatchRoomParticipant>
    {
        public void Configure(EntityTypeBuilder<WatchRoomParticipant> builder)
        {
            builder.Property(p => p.ConnectionId).HasMaxLength(200);

            // Child of the room: deleting a room takes its participants with it.
            builder.HasOne(p => p.WatchRoom)
                .WithMany(r => r.Participants)
                .HasForeignKey(p => p.WatchRoomId)
                .OnDelete(DeleteBehavior.Cascade);

            builder.HasOne(p => p.User)
                .WithMany()
                .HasForeignKey(p => p.UserId)
                .OnDelete(DeleteBehavior.Restrict);

            // One membership row per user per room (reused across re-joins).
            builder.HasIndex(p => new { p.WatchRoomId, p.UserId }).IsUnique();

            // No two *connected* participants may hold the same seat. Filtered so freed seats
            // (IsConnected = false) don't block re-assignment.
            builder.HasIndex(p => new { p.WatchRoomId, p.SeatNumber })
                .IsUnique()
                .HasFilter("[IsConnected] = 1");
        }
    }
}
