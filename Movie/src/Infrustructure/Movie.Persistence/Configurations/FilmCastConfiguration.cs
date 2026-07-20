using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Movie.Domain.Models.Content;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Persistence.Configurations
{
    public class FilmCastConfiguration : IEntityTypeConfiguration<FilmCast>
    {
        public void Configure(EntityTypeBuilder<FilmCast> builder)
        {
            builder.HasOne(fc => fc.Film)
                .WithMany(f => f.FilmCasts)
                .HasForeignKey(fc => fc.FilmId)
                .OnDelete(DeleteBehavior.Cascade);

            builder.HasOne(fc => fc.Actor)
                .WithMany(a => a.FilmCasts)
                .HasForeignKey(fc => fc.ActorId)
                .OnDelete(DeleteBehavior.Restrict);
        }
    }
}
