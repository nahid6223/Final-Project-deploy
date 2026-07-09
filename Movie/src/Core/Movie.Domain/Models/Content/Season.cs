using Movie.Domain.Models.Common;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Domain.Models.Content
{
    public class Season : BaseEntity
    {
        public int SeasonNumber { get; set; }

        public Guid SeriesId { get; set; }
        public Series Series { get; set; }

        public ICollection<Episode> Episodes { get; set; } = new List<Episode>();
    }
}
