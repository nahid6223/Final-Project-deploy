using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Movie.Domain.Models.Voting;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Persistence.Configurations
{
    public class WeeklyMovieVoteConfiguration : IEntityTypeConfiguration<WeeklyMovieVote>
    {
        public void Configure(EntityTypeBuilder<WeeklyMovieVote> builder)
        {
            builder.HasOne(v => v.User)
                .WithMany()
                .HasForeignKey(v => v.UserId)
                .OnDelete(DeleteBehavior.Restrict);

            builder.HasOne(v => v.Film)
                .WithMany()
                .HasForeignKey(v => v.FilmId)
                .OnDelete(DeleteBehavior.Restrict);

            builder.HasIndex(v => new { v.UserId, v.WeekStartDate })
                .IsUnique();
        }
    }
}
