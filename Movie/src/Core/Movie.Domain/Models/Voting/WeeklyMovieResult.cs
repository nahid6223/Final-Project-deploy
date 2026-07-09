using Movie.Domain.Models.Common;
using Movie.Domain.Models.Content;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Domain.Models.Voting
{
    public class WeeklyMovieResult : BaseEntity
    {
        public DateTime WeekStartDate { get; set; }

        public Guid WinnerFilmId { get; set; }
        public Film WinnerFilm { get; set; }
        public int TotalVotes { get; set; }
    }
}
