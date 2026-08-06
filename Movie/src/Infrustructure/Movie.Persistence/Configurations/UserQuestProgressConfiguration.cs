using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Movie.Domain.Models.Gamification;

namespace Movie.Persistence.Configurations
{
    public class UserQuestProgressConfiguration : IEntityTypeConfiguration<UserQuestProgress>
    {
        public void Configure(EntityTypeBuilder<UserQuestProgress> builder)
        {
            builder.Property(p => p.CycleKey).HasMaxLength(20);

            builder.HasOne(p => p.Quest)
                .WithMany(q => q.Progress)
                .HasForeignKey(p => p.QuestId)
                .OnDelete(DeleteBehavior.Restrict);

            builder.HasOne(p => p.User)
                .WithMany()
                .HasForeignKey(p => p.UserId)
                .OnDelete(DeleteBehavior.Restrict);

            // One completion per (user, quest, cycle). CycleKey is NULL for one-time/tiered quests,
            // and SQL Server allows only a single NULL per (UserId, QuestId) — enforcing exactly one
            // row there — while distinct week keys keep the repeatable quest one-per-cycle.
            builder.HasIndex(p => new { p.UserId, p.QuestId, p.CycleKey }).IsUnique();
        }
    }
}
