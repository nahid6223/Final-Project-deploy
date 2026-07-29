using Movie.Application.Dtos.WeeklyMovieVote;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Services.Internal.Interfaces
{
    public interface IWeeklyMovieVoteService
    {
        Task<GetWeeklyMovieVoteDto> VoteAsync(Guid userId, CreateWeeklyMovieVoteDto dto);
        Task<GetWeeklyMovieVoteDto?> GetMyCurrentVoteAsync(Guid userId);
        Task<List<GetWeeklyMovieResultDto>> GetPastResultsAsync();
        Task<GetWeeklyMovieResultDto?> GetCurrentWeekWinnerAsync();
        Task<List<GetWeeklyCandidateDto>> GetCandidatesAsync(Guid userId);
    }
}
