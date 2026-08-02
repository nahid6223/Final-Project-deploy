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
    public class GroupConfiguration : IEntityTypeConfiguration<Group>
    {
        public void Configure(EntityTypeBuilder<Group> builder)
        {
            builder.HasOne(g => g.OwnerUser)
                .WithMany()
                .HasForeignKey(g => g.OwnerId)
                .OnDelete(DeleteBehavior.Restrict);

            // Bounded so it can be indexed for invite-code lookups (uniqueness ensured by
            // generation entropy, not a DB constraint).
            builder.Property(g => g.InviteCode).HasMaxLength(64);
            builder.HasIndex(g => g.InviteCode);
        }
    }
}
