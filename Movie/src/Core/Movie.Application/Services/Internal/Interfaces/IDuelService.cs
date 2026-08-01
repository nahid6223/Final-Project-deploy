using Movie.Application.Dtos.Duel;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Services.Internal.Interfaces
{
    public interface IDuelService
    {
        Task<List<GetDuelDto>> GetByTournamentAsync(Guid tournamentId);
        Task<List<GetDuelDto>> GetActiveTodayAsync(Guid tournamentId);
        Task<GetDuelDto> CreateAsync(CreateDuelDto dto);
        Task VoteAsync(Guid userId, CreateDuelVoteDto dto);

        /// <summary>
        /// The duel ids in a tournament the given user has already voted on — the
        /// source of truth for the client's voted/locked state (scoped by JWT userId,
        /// so it can't leak between accounts on a shared browser).
        /// </summary>
        Task<List<Guid>> GetMyVotedDuelIdsAsync(Guid userId, Guid tournamentId);

        /// <summary>
        /// Admin edit of a Round 1 matchup — swap either/both films. Only valid while the
        /// duel has no votes and no winner (i.e. the round hasn't started receiving votes).
        /// </summary>
        Task<GetDuelDto> UpdateMatchupAsync(Guid duelId, UpdateDuelMatchupDto dto);
    }
}
