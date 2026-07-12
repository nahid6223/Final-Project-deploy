using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.Duel
{
    public record CreateDuelDto(
         Guid TournamentId,
         Guid FilmAId,
         Guid FilmBId,
         int RoundNumber,
         int PositionInRound,
         DateTime StartDate,
         DateTime EndDate
     );
}
