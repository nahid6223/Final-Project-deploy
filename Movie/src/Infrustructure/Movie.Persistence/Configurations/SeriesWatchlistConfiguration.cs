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
    public class SeriesWatchlistConfiguration : IEntityTypeConfiguration<SeriesWatchlist>
    {
        public void Configure(EntityTypeBuilder<SeriesWatchlist> builder)
        {
            builder.HasOne(w => w.User)
                .WithMany()
                .HasForeignKey(w => w.UserId)
                .OnDelete(DeleteBehavior.Restrict);

            builder.HasOne(w => w.Series)
                .WithMany()
                .HasForeignKey(w => w.SeriesId)
                .OnDelete(DeleteBehavior.Restrict);

            builder.HasIndex(w => new { w.UserId, w.SeriesId }).IsUnique();
        }
    }
}
