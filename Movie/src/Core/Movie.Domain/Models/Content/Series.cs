using Movie.Domain.Models.Common;
using System;
using System.Collections.Generic;
using System.Diagnostics.Metrics;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Domain.Models.Content
{
    public class Series : BaseEntity
    {
        public string Title { get; set; }
        public string? Description { get; set; }
        public DateTime ReleaseDate { get; set; }
        public double? ImdbRating { get; set; }
        public string? PosterUrl { get; set; }
        public string? TrailerUrl { get; set; }
        public Guid CountryId { get; set; }       
        public Country Country { get; set; }     

        public ICollection<Season> Seasons { get; set; } = new List<Season>();
        public ICollection<SeriesCategory> SeriesCategories { get; set; } = new List<SeriesCategory>();
    }
}
