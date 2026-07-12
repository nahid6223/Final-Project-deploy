using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.Duel
{
    public record GetDuelDto(
        Guid Id,
        Guid TournamentId,
        Guid FilmAId,
        string FilmATitle,
        int FilmAVotes,
        Guid FilmBId,
        string FilmBTitle,
        int FilmBVotes,
        int RoundNumber,
        int PositionInRound,
        DateTime StartDate,
        DateTime EndDate,
        Guid? WinnerFilmId
    );
}
