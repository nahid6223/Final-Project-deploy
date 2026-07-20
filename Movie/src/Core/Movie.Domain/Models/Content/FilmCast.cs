using Movie.Domain.Models.Common;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Domain.Models.Content
{
    public class FilmCast : BaseEntity
    {
            public Guid FilmId { get; set; }
            public Film Film { get; set; } = null!;

            public Guid ActorId { get; set; }
            public Actor Actor { get; set; } = null!;

            public string CharacterName { get; set; } = null!;
            public int Order { get; set; }
     
    }
}
