using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.WeeklyMovieVote
{
    public record GetWeeklyMovieVoteDto(
        Guid Id,
        Guid UserId,
        Guid FilmId,
        string FilmTitle,
        DateTime WeekStartDate
    );
}
