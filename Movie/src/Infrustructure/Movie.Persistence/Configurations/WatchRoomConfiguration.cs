using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Movie.Domain.Models.Social;

namespace Movie.Persistence.Configurations
{
    public class WatchRoomConfiguration : IEntityTypeConfiguration<WatchRoom>
    {
        public void Configure(EntityTypeBuilder<WatchRoom> builder)
        {
            builder.Property(r => r.RoomCode).HasMaxLength(6).IsRequired();
            // Share-by-code lookups must be fast and collision-free.
            builder.HasIndex(r => r.RoomCode).IsUnique();

            builder.Property(r => r.Name).HasMaxLength(100).IsRequired();

            // Content FKs — Restrict so a room never cascades a film/episode delete (and vice-versa).
            builder.HasOne(r => r.Film)
                .WithMany()
                .HasForeignKey(r => r.FilmId)
                .OnDelete(DeleteBehavior.Restrict);

            builder.HasOne(r => r.Episode)
                .WithMany()
                .HasForeignKey(r => r.EpisodeId)
                .OnDelete(DeleteBehavior.Restrict);

            builder.HasOne(r => r.CreatedByUser)
                .WithMany()
                .HasForeignKey(r => r.CreatedByUserId)
                .OnDelete(DeleteBehavior.Restrict);

            // Exactly one of Film / Episode must be set. Enforced in the DB as a second line of
            // defence behind the application-layer validation.
            builder.ToTable(t => t.HasCheckConstraint(
                "CK_WatchRoom_ExactlyOneContent",
                "([FilmId] IS NOT NULL AND [EpisodeId] IS NULL) OR ([FilmId] IS NULL AND [EpisodeId] IS NOT NULL)"));

            // The stale-room reaper filters on IsActive + LastActivityAt.
            builder.HasIndex(r => new { r.IsActive, r.LastActivityAt });
        }
    }
}
