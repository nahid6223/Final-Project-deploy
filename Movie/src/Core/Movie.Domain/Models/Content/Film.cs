using Movie.Domain.Models.Common;
using System;
using System.Collections.Generic;
using System.Diagnostics.Metrics;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Domain.Models.Content
{
    public class Film : BaseEntity
    {
        public string Title { get; set; }
        public string? Description { get; set; }
        public DateTime ReleaseDate { get; set; }
        public int DurationMinutes { get; set; }
        public double? ImdbRating { get; set; }
        public string? PosterUrl { get; set; }
        public string? TrailerUrl { get; set; }
        public string? VideoUrl { get; set; }
        public string? LogoUrl { get; set; }
        public string? BackdropUrl { get; set; }
        public Guid CountryId { get; set; }        // ← yeni
        public Country Country { get; set; }        // ← yeni
        public double ReelRating { get; set; } = 0;
        public int ReelRatingCount { get; set; } = 0;

        /// <summary>
        /// TMDB movie id this row was imported from. Nullable (hand-entered rows have none);
        /// a unique filtered index makes bulk TMDB imports idempotent/duplicate-safe.
        /// </summary>
        public int? TmdbId { get; set; }

        /// <summary>
        /// TMDB "belongs_to_collection" data, backfilled from TMDB. A film with no
        /// collection leaves both null. Films sharing a TmdbCollectionId form a franchise;
        /// their in-series order is derived from <see cref="ReleaseDate"/> at query time.
        /// </summary>
        public int? TmdbCollectionId { get; set; }
        public string? CollectionName { get; set; }


        public ICollection<FilmCategory> FilmCategories { get; set; } = new List<FilmCategory>();
        public ICollection<FilmCast> FilmCasts { get; set; } = new List<FilmCast>();
        public ICollection<Review> Reviews { get; set; } = new List<Review>();
    }
}
