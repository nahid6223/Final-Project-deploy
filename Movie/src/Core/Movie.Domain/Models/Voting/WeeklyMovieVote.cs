using Movie.Domain.Models.Common;
using Movie.Domain.Models.Content;
using Movie.Domain.Models.Identity;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Domain.Models.Voting
{
    public class WeeklyMovieVote : BaseEntity
    {
        public Guid UserId { get; set; }
        public AppUser User { get; set; }

        public Guid FilmId { get; set; }
        public Film Film { get; set; }

        public DateTime WeekStartDate { get; set; }     // hansı həftəyə aiddir (məs. Bazar ertəsi tarixi)
    }
}
