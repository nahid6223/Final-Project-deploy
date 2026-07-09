using Movie.Domain.Models.Common;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Domain.Models.Content
{
    public class Episode : BaseEntity
    {
        public int EpisodeNumber { get; set; }
        public string Title { get; set; }
        public int DurationMinutes { get; set; }
        public string? VideoUrl { get; set; }
        public Guid SeasonId { get; set; }
        public Season Season { get; set; }
    }
}
