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
    public class WatchHistoryConfiguration : IEntityTypeConfiguration<WatchHistory>
    {
        public void Configure(EntityTypeBuilder<WatchHistory> builder)
        {
            builder.HasOne(w => w.User)
                .WithMany()
                .HasForeignKey(w => w.UserId)
                .OnDelete(DeleteBehavior.Restrict);

            builder.HasOne(w => w.Film)
                .WithMany()
                .HasForeignKey(w => w.FilmId)
                .OnDelete(DeleteBehavior.Restrict);

            builder.HasOne(w => w.Episode)
                .WithMany()
                .HasForeignKey(w => w.EpisodeId)
                .OnDelete(DeleteBehavior.Restrict);

            builder.Property(w => w.WatchCount)
                .HasDefaultValue(1);

            builder.Property(w => w.PositionSeconds)
                .HasDefaultValue(0);

            builder.HasIndex(w => new { w.UserId, w.FilmId })
                .IsUnique()
                .HasFilter("[FilmId] IS NOT NULL");

            builder.HasIndex(w => new { w.UserId, w.EpisodeId })
                .IsUnique()
                .HasFilter("[EpisodeId] IS NOT NULL");
        }
    }
}
