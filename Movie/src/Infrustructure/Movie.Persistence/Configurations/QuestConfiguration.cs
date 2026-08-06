using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Movie.Domain.Models.Gamification;

namespace Movie.Persistence.Configurations
{
    public class QuestConfiguration : IEntityTypeConfiguration<Quest>
    {
        public void Configure(EntityTypeBuilder<Quest> builder)
        {
            builder.Property(q => q.Title).IsRequired().HasMaxLength(150);
            builder.Property(q => q.Description).HasMaxLength(500);
            builder.Property(q => q.Icon).HasMaxLength(80);

            // Titles are the seed's idempotency key (top-up by Title), so keep them unique.
            builder.HasIndex(q => q.Title).IsUnique();
        }
    }
}
