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
                predicate: v => v.WeekStartDate == weekStartDate);

            if (!votes.Any())
                return; // bu həftə heç kim səs verməyibsə, nəticə yaratma

            var winnerGroup = votes
                .GroupBy(v => v.FilmId)
                .OrderByDescending(g => g.Count())
                .First();

            var result = new WeeklyMovieResult
            {
                WeekStartDate = weekStartDate,
                WinnerFilmId = winnerGroup.Key,
                TotalVotes = winnerGroup.Count()
            };

            await _resultRepository.AddAsync(result);
            await _resultRepository.SaveChangesAsync();
        }

        private static DateTime GetCurrentWeekStart()
        {
            var today = DateTime.UtcNow.Date;
            var diff = (7 + (today.DayOfWeek - DayOfWeek.Monday)) % 7;
            return today.AddDays(-diff);
        }
    }
}
