using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Movie.Domain.Models.Social;

namespace Movie.Persistence.Configurations
{
    public class UserFollowConfiguration : IEntityTypeConfiguration<UserFollow>
    {
        public void Configure(EntityTypeBuilder<UserFollow> builder)
        {
            // Both sides point at AspNetUsers — Restrict to avoid multiple cascade paths.
            builder.HasOne(f => f.Follower)
                .WithMany()
                .HasForeignKey(f => f.FollowerId)
                .OnDelete(DeleteBehavior.Restrict);

            builder.HasOne(f => f.Following)
                .WithMany()
                .HasForeignKey(f => f.FollowingId)
                .OnDelete(DeleteBehavior.Restrict);

            // Status is always written explicitly by the service. We deliberately do NOT use a
            // store default here: FollowStatus.Pending == 0 is the CLR default, and a fluent
            // HasDefaultValue would make EF treat "Pending" as unset and persist the store
            // default (Accepted) instead — silently granting access to unapproved requests.
            builder.Property(f => f.Status);

            // One follow per (follower, following) pair.
            builder.HasIndex(f => new { f.FollowerId, f.FollowingId }).IsUnique();
        }
    }
}
