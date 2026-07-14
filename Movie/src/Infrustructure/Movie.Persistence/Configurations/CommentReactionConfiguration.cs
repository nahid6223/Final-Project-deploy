using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Movie.Domain.Models.Social;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Persistence.Configurations
{
    public class CommentReactionConfiguration : IEntityTypeConfiguration<CommentReaction>
    {
        public void Configure(EntityTypeBuilder<CommentReaction> builder)
        {
            builder.HasIndex(cr => new { cr.GroupCommentId, cr.UserId }).IsUnique();

            builder.HasOne(cr => cr.GroupComment)
                .WithMany(c => c.Reactions)
                .HasForeignKey(cr => cr.GroupCommentId)
                .OnDelete(DeleteBehavior.Cascade);

            builder.HasOne(cr => cr.User)
                .WithMany()
                .HasForeignKey(cr => cr.UserId)
                .OnDelete(DeleteBehavior.Restrict);
        }
    }
}
