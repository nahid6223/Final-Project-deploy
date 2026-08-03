using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Movie.Domain.Models.Social;

namespace Movie.Persistence.Configurations
{
    public class GroupReportConfiguration : IEntityTypeConfiguration<GroupReport>
    {
        public void Configure(EntityTypeBuilder<GroupReport> builder)
        {
            builder.HasOne(r => r.Group)
                .WithMany()
                .HasForeignKey(r => r.GroupId)
                .OnDelete(DeleteBehavior.Cascade); // reports die with the group

            builder.HasOne(r => r.Reporter)
                .WithMany()
                .HasForeignKey(r => r.ReporterId)
                .OnDelete(DeleteBehavior.Restrict);

            builder.HasOne(r => r.TargetUser)
                .WithMany()
                .HasForeignKey(r => r.TargetUserId)
                .OnDelete(DeleteBehavior.Restrict);

            builder.HasOne(r => r.TargetMessage)
                .WithMany()
                .HasForeignKey(r => r.TargetMessageId)
                .OnDelete(DeleteBehavior.Restrict); // messages are soft-deleted, never hard-deleted

            builder.HasOne(r => r.ResolvedByUser)
                .WithMany()
                .HasForeignKey(r => r.ResolvedByUserId)
                .OnDelete(DeleteBehavior.Restrict);

            // Pending reports are listed per group.
            builder.HasIndex(r => new { r.GroupId, r.Status });
        }
    }

    public class GroupWarningConfiguration : IEntityTypeConfiguration<GroupWarning>
    {
        public void Configure(EntityTypeBuilder<GroupWarning> builder)
        {
            builder.HasOne(w => w.Group)
                .WithMany()
                .HasForeignKey(w => w.GroupId)
                .OnDelete(DeleteBehavior.Cascade);

            builder.HasOne(w => w.User)
                .WithMany()
                .HasForeignKey(w => w.UserId)
                .OnDelete(DeleteBehavior.Restrict);

            builder.HasOne(w => w.IssuedByUser)
                .WithMany()
                .HasForeignKey(w => w.IssuedByUserId)
                .OnDelete(DeleteBehavior.Restrict);

            // Warning counts are aggregated per member.
            builder.HasIndex(w => new { w.GroupId, w.UserId });
        }
    }

    public class GroupBanConfiguration : IEntityTypeConfiguration<GroupBan>
    {
        public void Configure(EntityTypeBuilder<GroupBan> builder)
        {
            builder.HasOne(b => b.Group)
                .WithMany()
                .HasForeignKey(b => b.GroupId)
                .OnDelete(DeleteBehavior.Cascade);

            builder.HasOne(b => b.User)
                .WithMany()
                .HasForeignKey(b => b.UserId)
                .OnDelete(DeleteBehavior.Restrict);

            builder.HasOne(b => b.BannedByUser)
                .WithMany()
                .HasForeignKey(b => b.BannedByUserId)
                .OnDelete(DeleteBehavior.Restrict);

            builder.HasOne(b => b.LiftedByUser)
                .WithMany()
                .HasForeignKey(b => b.LiftedByUserId)
                .OnDelete(DeleteBehavior.Restrict);

            // Active-ban lookups filter by group + user.
            builder.HasIndex(b => new { b.GroupId, b.UserId });
        }
    }
}
