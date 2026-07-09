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
        public Guid CountryId { get; set; }        // ← yeni
        public Country Country { get; set; }        // ← yeni


        public ICollection<FilmCategory> FilmCategories { get; set; } = new List<FilmCategory>();
    }
}
