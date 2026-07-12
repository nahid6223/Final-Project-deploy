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
    public class WeeklyMovieResultConfiguration : IEntityTypeConfiguration<WeeklyMovieResult>
    {
        public void Configure(EntityTypeBuilder<WeeklyMovieResult> builder)
        {
            builder.HasOne(r => r.WinnerFilm)
                .WithMany()
                .HasForeignKey(r => r.WinnerFilmId)
                .OnDelete(DeleteBehavior.Restrict);
        }
    }
}
