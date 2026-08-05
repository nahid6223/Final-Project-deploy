using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Movie.Domain.Models.Content;

namespace Movie.Persistence.Configurations
{
    public class SeriesConfiguration : IEntityTypeConfiguration<Series>
    {
        public void Configure(EntityTypeBuilder<Series> builder)
        {
            // Filtered unique index on the external TMDB id: allows many NULLs (hand-entered
            // rows) but keeps a single row per TMDB id, so re-running a bulk import cannot
            // create duplicates. Mirrors the Films/Actors TmdbId index.
            builder.HasIndex(s => s.TmdbId)
                .IsUnique()
                .HasFilter("[TmdbId] IS NOT NULL");
        }
    }
}
