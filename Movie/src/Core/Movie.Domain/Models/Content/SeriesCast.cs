using Movie.Domain.Models.Common;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Domain.Models.Content
{
    public class SeriesCast : BaseEntity
    {
        public Guid SeriesId { get; set; }
        public Series Series { get; set; } = null!;

        public Guid ActorId { get; set; }
        public Actor Actor { get; set; } = null!;

        public string CharacterName { get; set; } = null!;
        public int Order { get; set; }
    }
}
