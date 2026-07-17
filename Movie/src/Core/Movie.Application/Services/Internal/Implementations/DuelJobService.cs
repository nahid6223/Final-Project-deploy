using Microsoft.EntityFrameworkCore;
using Movie.Application.Services.Internal.Interfaces;
using Movie.Domain.Interfaces.Repositories;
using Movie.Domain.Models.Duel;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Services.Internal.Implementations
{
    public class DuelJobService : IDuelJobService
    {
        private readonly IDuelRepository _duelRepository;
        private readonly ITournamentRepository _tournamentRepository;

        public DuelJobService(IDuelRepository duelRepository, ITournamentRepository tournamentRepository)
        {
            _duelRepository = duelRepository;
            _tournamentRepository = tournamentRepository;
        }

        public async Task ProcessFinishedDuelsAsync()
        {
            var now = DateTime.UtcNow;

            // 1. Vaxtı bitmiş, amma qalibi hələ təyin olunmamış duel-ləri tap
            var finishedDuels = await _duelRepository.GetAllAsync(
                predicate: d => d.EndDate <= now && d.WinnerFilmId == null,
                include: q => q.Include(d => d.Votes),
                enableTracking: true);

            if (!finishedDuels.Any())
                return;

            // 2. Hər birinin qalibini təyin et
            foreach (var duel in finishedDuels)
            {
                var votesForA = duel.Votes.Count(v => v.VotedFilmId == duel.FilmAId);
                var votesForB = duel.Votes.Count(v => v.VotedFilmId == duel.FilmBId);

                // Bərabərlikdə FilmA qalib sayılır (sadə qayda)
                duel.WinnerFilmId = votesForB > votesForA ? duel.FilmBId : duel.FilmAId;

                _duelRepository.Update(duel);
            }

            await _duelRepository.SaveChangesAsync();

            // 3. Təsirlənən hər tournament+round üçün, həmin raund tam bitibsə, növbəti raundu yarat
            var affectedGroups = finishedDuels
                .Select(d => new { d.TournamentId, d.RoundNumber })
                .Distinct();

            foreach (var group in affectedGroups)
            {
                await TryCreateNextRoundAsync(group.TournamentId, group.RoundNumber);
            }
        }

        private async Task TryCreateNextRoundAsync(Guid tournamentId, int currentRound)
        {
            var roundDuels = await _duelRepository.GetAllAsync(
                predicate: d => d.TournamentId == tournamentId && d.RoundNumber == currentRound,
                enableTracking: false);

            // Raunddakı bütün duel-lər bitməyibsə, hələ növbəti raundu yaratma
            if (roundDuels.Any(d => d.WinnerFilmId == null))
                return;

            var orderedDuels = roundDuels.OrderBy(d => d.PositionInRound).ToList();

            // Yalnız 1 duel qalıbsa — bu, final idi, Tournament-i bitir
            if (orderedDuels.Count == 1)
            {
                var tournament = await _tournamentRepository.GetByIdAsync(tournamentId, enableTracking: true);
                if (tournament != null && tournament.WinnerFilmId == null)
                {
                    tournament.WinnerFilmId = orderedDuels[0].WinnerFilmId;
                    _tournamentRepository.Update(tournament);
                    await _tournamentRepository.SaveChangesAsync();
                }
                return;
            }

            // Növbəti raund üçün duel-lər artıq yaradılıbsa, təkrar yaratma (idempotency)
            var nextRoundExists = await _duelRepository.AnyAsync(
                d => d.TournamentId == tournamentId && d.RoundNumber == currentRound + 1);

            if (nextRoundExists)
                return;

            var newDuels = new List<Duel>();
            var lastDuel = orderedDuels.Last();
            var duration = lastDuel.EndDate - lastDuel.StartDate;
            var newStartDate = DateTime.UtcNow;
            var newEndDate = newStartDate.Add(duration);

            for (int i = 0; i < orderedDuels.Count; i += 2)
            {
                var duelA = orderedDuels[i];
                var duelB = orderedDuels[i + 1];

                newDuels.Add(new Duel
                {
                    TournamentId = tournamentId,
                    FilmAId = duelA.WinnerFilmId!.Value,
                    FilmBId = duelB.WinnerFilmId!.Value,
                    RoundNumber = currentRound + 1,
                    PositionInRound = (i / 2) + 1,
                    StartDate = newStartDate,
                    EndDate = newEndDate
                });
            }

            await _duelRepository.AddRangeAsync(newDuels);
            await _duelRepository.SaveChangesAsync();
        }
    }
}
