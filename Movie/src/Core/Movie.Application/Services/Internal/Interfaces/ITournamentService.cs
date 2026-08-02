using Movie.Application.Dtos.Tournament;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Services.Internal.Interfaces
{
    public interface ITournamentService
    {
        Task<List<GetTournamentDto>> GetAllAsync();
        Task<GetTournamentDto?> GetActiveAsync();
        Task<GetTournamentDto> CreateAsync(CreateTournamentDto dto);

        /// <summary>
        /// Admin action: picks the top-N films by IMDb rating, shuffles them into Round 1
        /// pairs, and creates the Tournament + Round 1 duels. Subsequent rounds are grown
        /// automatically by the existing Hangfire job.
        /// </summary>
        Task<GetTournamentDto> StartNewTournamentAsync(StartTournamentDto dto);

        /// <summary>
        /// Admin action: end/deactivate a tournament by pushing its EndDate into the past so
        /// it's no longer "active" and a new one can start. Unresolved duels are left abandoned
        /// (the paced bracket simply freezes — the auto-round job never advances it).
        /// </summary>
        Task CancelAsync(Guid tournamentId);

        /// <summary>
        /// Permanently delete a tournament and its duels (duel votes cascade). Only allowed
        /// for non-active tournaments — a live one must be cancelled first.
        /// </summary>
        Task DeleteAsync(Guid tournamentId);
    }
}
