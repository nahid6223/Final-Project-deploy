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
    }
}
