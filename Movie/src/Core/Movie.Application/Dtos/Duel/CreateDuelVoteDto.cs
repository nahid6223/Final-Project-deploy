using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.Duel
{
    public record CreateDuelVoteDto(
        Guid DuelId,
        Guid UserId,
        Guid VotedFilmId
    );
}
