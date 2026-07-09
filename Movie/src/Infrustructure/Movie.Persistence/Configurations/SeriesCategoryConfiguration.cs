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
    public class SeriesCategoryConfiguration : IEntityTypeConfiguration<SeriesCategory>
    {
        public void Configure(EntityTypeBuilder<SeriesCategory> builder)
        {
            builder.HasKey(sc => new { sc.SeriesId, sc.CategoryId });

            builder.HasOne(sc => sc.Series)
                .WithMany(s => s.SeriesCategories)
                .HasForeignKey(sc => sc.SeriesId);

            builder.HasOne(sc => sc.Category)
                .WithMany(c => c.SeriesCategories)
                .HasForeignKey(sc => sc.CategoryId);
        }
    }
}
