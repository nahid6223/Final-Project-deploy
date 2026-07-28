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
    }
}
