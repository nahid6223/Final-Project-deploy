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
    public class GroupCommentConfiguration : IEntityTypeConfiguration<GroupComment>
    {
        public void Configure(EntityTypeBuilder<GroupComment> builder)
        {
            builder.HasOne(c => c.User)
                .WithMany()
                .HasForeignKey(c => c.UserId)
                .OnDelete(DeleteBehavior.Restrict);

            builder.HasOne(c => c.GroupPost)
                .WithMany(p => p.Comments)
                .HasForeignKey(c => c.GroupPostId)
                .OnDelete(DeleteBehavior.Cascade);
        }
    }
}
