using Movie.Domain.Models.Common;
using Movie.Domain.Models.Identity;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Domain.Models.Content
{
    public class Review : BaseEntity
    {
        public Guid UserId { get; set; }
        public AppUser User { get; set; } = null!;

        public Guid? FilmId { get; set; }
        public Film? Film { get; set; }

        public Guid? SeriesId { get; set; }
        public Series? Series { get; set; }

        public int? Rating { get; set; }
        public string? Comment { get; set; }
    }
}
