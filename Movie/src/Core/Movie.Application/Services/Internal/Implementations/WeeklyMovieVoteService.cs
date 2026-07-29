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

        public async Task<GetWeeklyMovieVoteDto> VoteAsync(Guid userId, CreateWeeklyMovieVoteDto dto)
        {
            var weekStartDate = GetCurrentWeekStart();

            // Qayda 1: istifadəçi yalnız İZLƏDİYİ (tamamlanmış) filmlərə səs verə bilər
            var hasWatched = await _watchHistoryRepository.AnyAsync(
                w => w.UserId == userId && w.FilmId == dto.FilmId && w.IsCompleted);

            if (!hasWatched)
                throw new InvalidOperationException("Yalnız izlədiyiniz filmlərə səs verə bilərsiniz.");

            // Qayda 2: (UserId, WeekStartDate) unique — bu həftə artıq səs veribsə, yenidən verə bilməz
            var existingVote = await _voteRepository.GetAsync(
                v => v.UserId == userId && v.WeekStartDate == weekStartDate,
                enableTracking: true);

            if (existingVote != null)
                throw new InvalidOperationException("Bu həftə artıq səs vermisiniz.");

            var vote = new WeeklyMovieVote
            {
                UserId = userId,
                FilmId = dto.FilmId,
                WeekStartDate = weekStartDate
            };

            await _voteRepository.AddAsync(vote);
            await _voteRepository.SaveChangesAsync();

            var created = await _voteRepository.GetByIdAsync(
                vote.Id, include: q => q.Include(v => v.Film));

            return MapToDto(created!);
        }

        // Source of truth for the "have I already voted this week" UI state. The
        // client must call this on every mount instead of trusting local storage,
        // because the DB row is the only thing that survives a server restart.
        public async Task<GetWeeklyMovieVoteDto?> GetMyCurrentVoteAsync(Guid userId)
        {
            var weekStartDate = GetCurrentWeekStart();

            var vote = await _voteRepository.GetAsync(
                v => v.UserId == userId && v.WeekStartDate == weekStartDate,
                include: q => q.Include(v => v.Film));

            return vote == null ? null : MapToDto(vote);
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

        public async Task<List<GetWeeklyCandidateDto>> GetCandidatesAsync(Guid userId)
        {
            var weekStartDate = GetCurrentWeekStart();

            var histories = await _watchHistoryRepository.GetAllAsync(
                predicate: w => w.UserId == userId
                    && w.FilmId != null
                    && w.IsCompleted
                    && w.WatchedAt >= weekStartDate,
                include: q => q.Include(w => w.Film));

            return histories
                .Where(w => w.Film != null)
                .GroupBy(w => w.FilmId!.Value)
                .Select(g => g.OrderByDescending(w => w.WatchedAt).First())
                .Select(w => new GetWeeklyCandidateDto(
                    w.Film!.Id,
                    w.Film.Title,
                    w.Film.PosterUrl,
                    w.Film.ImdbRating,
                    w.Film.ReelRating,
                    w.WatchedAt
                ))
                .OrderByDescending(c => c.WatchedAt)
                .ToList();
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
