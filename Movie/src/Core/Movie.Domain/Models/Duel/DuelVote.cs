using Movie.Domain.Models.Common;
using Movie.Domain.Models.Content;
using Movie.Domain.Models.Identity;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Domain.Models.Duel
{
    public class DuelVote : BaseEntity
    {
        public Guid DuelId { get; set; }
        public Duel Duel { get; set; }

        public Guid UserId { get; set; }
        public AppUser User { get; set; }

        public Guid VotedFilmId { get; set; }
        public Film VotedFilm { get; set; }
    }
}
