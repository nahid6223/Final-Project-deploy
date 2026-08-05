using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Movie.Domain.Models.Identity;

namespace Movie.Persistence.Configurations
{
    public class RefreshTokenConfiguration : IEntityTypeConfiguration<RefreshToken>
    {
        public void Configure(EntityTypeBuilder<RefreshToken> builder)
        {
            builder.Property(t => t.TokenHash).IsRequired().HasMaxLength(256);
            builder.Property(t => t.ReplacedByTokenHash).HasMaxLength(256);
            builder.Property(t => t.CreatedByIp).HasMaxLength(64);

            // Refresh lookup is by hash — index it, and it's unique per issued token.
            builder.HasIndex(t => t.TokenHash).IsUnique();

            // Reuse-detection revokes all of a user's tokens — index the FK for that sweep.
            builder.HasIndex(t => t.UserId);

            builder.HasOne(t => t.User)
                .WithMany()
                .HasForeignKey(t => t.UserId)
                .OnDelete(DeleteBehavior.Cascade);
        }
    }
}
