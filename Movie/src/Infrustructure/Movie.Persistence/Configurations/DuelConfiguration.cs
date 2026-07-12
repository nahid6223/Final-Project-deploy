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
    public class DuelConfiguration : IEntityTypeConfiguration<Duel>
    {
        public void Configure(EntityTypeBuilder<Duel> builder)
        {
            builder.HasOne(d => d.FilmA)
                .WithMany()
                .HasForeignKey(d => d.FilmAId)
                .OnDelete(DeleteBehavior.Restrict);

            builder.HasOne(d => d.FilmB)
                .WithMany()
                .HasForeignKey(d => d.FilmBId)
                .OnDelete(DeleteBehavior.Restrict);

            builder.HasOne(d => d.WinnerFilm)
                .WithMany()
                .HasForeignKey(d => d.WinnerFilmId)
                .OnDelete(DeleteBehavior.Restrict);
        }
    }
}
