using Microsoft.EntityFrameworkCore;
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
    public class WeeklyMovieVoteJobService : IWeeklyMovieVoteJobService
    {
        private readonly IWeeklyMovieVoteRepository _voteRepository;
        private readonly IWeeklyMovieResultRepository _resultRepository;

        public WeeklyMovieVoteJobService(
            IWeeklyMovieVoteRepository voteRepository,
            IWeeklyMovieResultRepository resultRepository)
        {
            _voteRepository = voteRepository;
            _resultRepository = resultRepository;
        }

        public async Task CalculateWeeklyResultAsync()
        {
            var weekStartDate = GetCurrentWeekStart();

            // Bu həftə üçün artıq nəticə hesablanıbsa, təkrar etmə (idempotency)
            var alreadyExists = await _resultRepository.AnyAsync(r => r.WeekStartDate == weekStartDate);
            if (alreadyExists)
                return;

            var votes = await _voteRepository.GetAllAsync(
                predicate: v => v.WeekStartDate == weekStartDate,
                include: q => q.Include(v => v.Film));

            if (!votes.Any())
                return; // bu həftə heç kim səs verməyibsə, nəticə yaratma

            var groups = votes
                .GroupBy(v => v.FilmId)
                .Select(g => new
                {
                    FilmId = g.Key,
                    Count = g.Count(),
                    ImdbRating = g.First().Film?.ImdbRating ?? 0,
                    ReelRating = g.First().Film?.ReelRating ?? 0
                })
                .ToList();

            var maxVotes = groups.Max(g => g.Count);
            var topByVotes = groups.Where(g => g.Count == maxVotes).ToList();

            var winnerFilmId = topByVotes.Count == 1
                ? topByVotes[0].FilmId
                : ResolveTie(topByVotes);

            var result = new WeeklyMovieResult
            {
                WeekStartDate = weekStartDate,
                WinnerFilmId = winnerFilmId,
                TotalVotes = maxVotes
            };

            await _resultRepository.AddAsync(result);
            await _resultRepository.SaveChangesAsync();
        }

        private static Guid ResolveTie<T>(List<T> candidates) where T : class
        {
            dynamic list = candidates;

            var maxImdb = ((IEnumerable<dynamic>)list).Max(c => (double)c.ImdbRating);
            var topByImdb = ((IEnumerable<dynamic>)list).Where(c => (double)c.ImdbRating == maxImdb).ToList();

            if (topByImdb.Count == 1)
                return (Guid)topByImdb[0].FilmId;

            var maxReel = ((IEnumerable<dynamic>)topByImdb).Max(c => (double)c.ReelRating);
            var topByReel = ((IEnumerable<dynamic>)topByImdb).Where(c => (double)c.ReelRating == maxReel).ToList();

            if (topByReel.Count == 1)
                return (Guid)topByReel[0].FilmId;

            var randomIndex = new Random().Next(topByReel.Count);
            return (Guid)topByReel[randomIndex].FilmId;
        }

        private static DateTime GetCurrentWeekStart()
        {
            var today = DateTime.UtcNow.Date;
            var diff = (7 + (today.DayOfWeek - DayOfWeek.Monday)) % 7;
            return today.AddDays(-diff);
        }
    }
}