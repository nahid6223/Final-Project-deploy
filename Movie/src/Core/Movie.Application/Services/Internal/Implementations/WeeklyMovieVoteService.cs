using Microsoft.EntityFrameworkCore;
using Movie.Application.Dtos.WeeklyMovieVote;
using Movie.Application.Services.Internal.Interfaces;
using Movie.Domain.Interfaces.Repositories;
using Movie.Domain.Models.Voting;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Services.Internal.Implementations
{
    public class WeeklyMovieVoteService : IWeeklyMovieVoteService
    {
        private readonly IWeeklyMovieVoteRepository _voteRepository;
        private readonly IWeeklyMovieResultRepository _resultRepository;
        private readonly IWatchHistoryRepository _watchHistoryRepository;

        public WeeklyMovieVoteService(
            IWeeklyMovieVoteRepository voteRepository,
            IWeeklyMovieResultRepository resultRepository,
            IWatchHistoryRepository watchHistoryRepository)
        {
            _voteRepository = voteRepository;
            _resultRepository = resultRepository;
            _watchHistoryRepository = watchHistoryRepository;
        }

        public async Task<GetWeeklyMovieVoteDto> VoteAsync(CreateWeeklyMovieVoteDto dto)
        {
            var weekStartDate = GetCurrentWeekStart();

            // Qayda 1: istifadəçi yalnız İZLƏDİYİ (tamamlanmış) filmlərə səs verə bilər
            var hasWatched = await _watchHistoryRepository.AnyAsync(
                w => w.UserId == dto.UserId && w.FilmId == dto.FilmId && w.IsCompleted);

            if (!hasWatched)
                throw new InvalidOperationException("Yalnız izlədiyiniz filmlərə səs verə bilərsiniz.");

            // Qayda 2: (UserId, WeekStartDate) unique — bu həftə artıq səs veribsə, yenidən verə bilməz
            var existingVote = await _voteRepository.GetAsync(
                v => v.UserId == dto.UserId && v.WeekStartDate == weekStartDate,
                enableTracking: true);

            if (existingVote != null)
                throw new InvalidOperationException("Bu həftə artıq səs vermisiniz.");

            var vote = new WeeklyMovieVote
            {
                UserId = dto.UserId,
                FilmId = dto.FilmId,
                WeekStartDate = weekStartDate
            };

            await _voteRepository.AddAsync(vote);
            await _voteRepository.SaveChangesAsync();

            var created = await _voteRepository.GetByIdAsync(
                vote.Id, include: q => q.Include(v => v.Film));

            return MapToDto(created!);
        }

        public async Task<List<GetWeeklyMovieResultDto>> GetPastResultsAsync()
        {
            var results = await _resultRepository.GetAllAsync(
                include: q => q.Include(r => r.WinnerFilm));

            return results
                .OrderByDescending(r => r.WeekStartDate)
                .Select(MapResultToDto)
                .ToList();
        }

        public async Task<GetWeeklyMovieResultDto?> GetCurrentWeekWinnerAsync()
        {
            var weekStartDate = GetCurrentWeekStart();

            var result = await _resultRepository.GetAsync(
                r => r.WeekStartDate == weekStartDate,
                include: q => q.Include(r => r.WinnerFilm));

            return result == null ? null : MapResultToDto(result);
        }

        private static DateTime GetCurrentWeekStart()
        {
            var today = DateTime.UtcNow.Date;
            var diff = (7 + (today.DayOfWeek - DayOfWeek.Monday)) % 7;
            return today.AddDays(-diff);
        }

        private static GetWeeklyMovieVoteDto MapToDto(WeeklyMovieVote vote)
        {
            return new GetWeeklyMovieVoteDto(
                vote.Id,
                vote.UserId,
                vote.FilmId,
                vote.Film?.Title ?? string.Empty,
                vote.WeekStartDate
            );
        }

        private static GetWeeklyMovieResultDto MapResultToDto(WeeklyMovieResult result)
        {
            return new GetWeeklyMovieResultDto(
                result.Id,
                result.WeekStartDate,
                result.WinnerFilmId,
                result.WinnerFilm?.Title ?? string.Empty,
                result.TotalVotes
            );
        }
    }
}
