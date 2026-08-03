using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Movie.Domain.Models.Social;

namespace Movie.Persistence.Configurations
{
    public class ChannelConfiguration : IEntityTypeConfiguration<Channel>
    {
        public void Configure(EntityTypeBuilder<Channel> builder)
        {
            builder.HasOne(c => c.CreatedByUser)
                .WithMany()
                .HasForeignKey(c => c.CreatedByUserId)
                .OnDelete(DeleteBehavior.Restrict);
        }
    }

    public class ChannelPostConfiguration : IEntityTypeConfiguration<ChannelPost>
    {
        public void Configure(EntityTypeBuilder<ChannelPost> builder)
        {
            builder.HasOne(p => p.Channel)
                .WithMany(c => c.Posts)
                .HasForeignKey(p => p.ChannelId)
                .OnDelete(DeleteBehavior.Restrict);

            builder.HasOne(p => p.AuthorUser)
                .WithMany()
                .HasForeignKey(p => p.AuthorUserId)
                .OnDelete(DeleteBehavior.Restrict);

            builder.HasOne(p => p.DeletedByUser)
                .WithMany()
                .HasForeignKey(p => p.DeletedByUserId)
                .OnDelete(DeleteBehavior.Restrict);
        }
    }

    public class ChannelReactionConfiguration : IEntityTypeConfiguration<ChannelReaction>
    {
        public void Configure(EntityTypeBuilder<ChannelReaction> builder)
        {
            builder.HasOne(r => r.ChannelPost)
                .WithMany(p => p.Reactions)
                .HasForeignKey(r => r.ChannelPostId)
                .OnDelete(DeleteBehavior.Cascade);

            builder.HasOne(r => r.User)
                .WithMany()
                .HasForeignKey(r => r.UserId)
                .OnDelete(DeleteBehavior.Restrict);

            builder.HasIndex(r => new { r.ChannelPostId, r.UserId }).IsUnique();
        }
    }

    public class ChannelSubscriptionConfiguration : IEntityTypeConfiguration<ChannelSubscription>
    {
        public void Configure(EntityTypeBuilder<ChannelSubscription> builder)
        {
            builder.HasOne(s => s.Channel)
                .WithMany(c => c.Subscriptions)
                .HasForeignKey(s => s.ChannelId)
                .OnDelete(DeleteBehavior.Restrict);

            builder.HasOne(s => s.User)
                .WithMany()
                .HasForeignKey(s => s.UserId)
                .OnDelete(DeleteBehavior.Restrict);

            builder.HasIndex(s => new { s.ChannelId, s.UserId }).IsUnique();
        }
    }
}
