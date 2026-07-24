using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.WeeklyMovieVote
{
    public record GetWeeklyCandidateDto(
         Guid FilmId,
         string Title,
         string? PosterUrl,
         double? ImdbRating,
         double ReelRating,
         DateTime WatchedAt
     );
}
