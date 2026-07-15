using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Movie.Domain.Models.Duel;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Persistence.Configurations
{
    public class DuelVoteConfiguration : IEntityTypeConfiguration<DuelVote>
    {
        public void Configure(EntityTypeBuilder<DuelVote> builder)
        {
            builder.HasOne(v => v.User)
                .WithMany()
                .HasForeignKey(v => v.UserId)
                .OnDelete(DeleteBehavior.Restrict);

            builder.HasOne(v => v.Duel)
                .WithMany(d => d.Votes)
                .HasForeignKey(v => v.DuelId)
                .OnDelete(DeleteBehavior.Cascade);

            builder.HasOne(v => v.VotedFilm)
                .WithMany()
                .HasForeignKey(v => v.VotedFilmId)
                .OnDelete(DeleteBehavior.Restrict);

            builder.HasIndex(v => new { v.DuelId, v.UserId })
                .IsUnique();
        }
    }
}
