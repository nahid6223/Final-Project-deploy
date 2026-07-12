using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.WeeklyMovieVote
{
    public record GetWeeklyMovieResultDto(
       Guid Id,
       DateTime WeekStartDate,
       Guid WinnerFilmId,
       string WinnerFilmTitle,
       int TotalVotes
   );
}
