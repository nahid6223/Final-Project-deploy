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
    public class SeriesCastConfiguration : IEntityTypeConfiguration<SeriesCast>
    {
        public void Configure(EntityTypeBuilder<SeriesCast> builder)
        {
            builder.HasOne(sc => sc.Series)
                .WithMany(s => s.SeriesCasts)
                .HasForeignKey(sc => sc.SeriesId)
                .OnDelete(DeleteBehavior.Cascade);

            builder.HasOne(sc => sc.Actor)
                .WithMany(a => a.SeriesCasts)
                .HasForeignKey(sc => sc.ActorId)
                .OnDelete(DeleteBehavior.Restrict);
        }
    }
}
