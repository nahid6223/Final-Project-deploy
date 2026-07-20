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
    public class ReviewConfiguration : IEntityTypeConfiguration<Review>
    {
        public void Configure(EntityTypeBuilder<Review> builder)
        {
            builder.HasOne(r => r.User)
                .WithMany()
                .HasForeignKey(r => r.UserId)
                .OnDelete(DeleteBehavior.Restrict);

            builder.HasOne(r => r.Film)
                .WithMany(f => f.Reviews)
                .HasForeignKey(r => r.FilmId)
                .OnDelete(DeleteBehavior.Restrict);

            builder.HasOne(r => r.Series)
                .WithMany(s => s.Reviews)
                .HasForeignKey(r => r.SeriesId)
                .OnDelete(DeleteBehavior.Restrict);

            builder.HasIndex(r => new { r.UserId, r.FilmId })
                .IsUnique()
                .HasFilter("[FilmId] IS NOT NULL");

            builder.HasIndex(r => new { r.UserId, r.SeriesId })
                .IsUnique()
                .HasFilter("[SeriesId] IS NOT NULL");
        }
    }
}
