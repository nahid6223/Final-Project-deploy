using Microsoft.EntityFrameworkCore;
using Movie.Application.Common;
using Movie.Application.Dtos.Tournament;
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
    public class TournamentService : ITournamentService
    {
        private readonly ITournamentRepository _tournamentRepository;
        private readonly IFilmRepository _filmRepository;
        private readonly IDuelRepository _duelRepository;

        public TournamentService(
            ITournamentRepository tournamentRepository,
            IFilmRepository filmRepository,
            IDuelRepository duelRepository)
        {
            _tournamentRepository = tournamentRepository;
            _filmRepository = filmRepository;
            _duelRepository = duelRepository;
        }

        public async Task<List<GetTournamentDto>> GetAllAsync()
        {
            var tournaments = await _tournamentRepository.GetAllAsync(
                include: q => q.Include(t => t.WinnerFilm));

            return tournaments.Select(MapToDto).ToList();
        }

        public async Task<GetTournamentDto?> GetActiveAsync()
        {
            var tournament = await _tournamentRepository.GetAsync(
                t => t.EndDate >= DateTime.UtcNow && t.StartDate <= DateTime.UtcNow,
                include: q => q.Include(t => t.WinnerFilm));

            return tournament == null ? null : MapToDto(tournament);
        }

        public async Task<GetTournamentDto> CreateAsync(CreateTournamentDto dto)
        {
            var tournament = new Tournament
            {
                Name = dto.Name,
                StartDate = dto.StartDate,
                EndDate = dto.EndDate,
                TotalFilms = dto.TotalFilms
            };

            await _tournamentRepository.AddAsync(tournament);
            await _tournamentRepository.SaveChangesAsync();

            return MapToDto(tournament);
        }

        public async Task<GetTournamentDto> StartNewTournamentAsync(StartTournamentDto dto)
        {
            var now = DateTime.UtcNow;

            // One live tournament at a time — GetActiveAsync assumes a single active bracket.
            var existingActive = await _tournamentRepository.GetAsync(
                t => t.WinnerFilmId == null && t.StartDate <= now && t.EndDate >= now);
            if (existingActive != null)
                throw new InvalidOperationException("Artıq aktiv bir turnir var. Yenisini başlatmazdan əvvəl onu bitirin.");

            // Default 64 (a power of 2) so every round has an even duel count — this keeps
            // the Hangfire auto-round job's pairwise bracketing from hitting an odd round.
            var totalFilms = dto.TotalFilms ?? 64;
            var roundHours = dto.RoundDurationHours ?? 24;
            if (totalFilms < 2) throw new InvalidOperationException("Turnir üçün ən azı 2 film lazımdır.");
            if (roundHours < 1) throw new InvalidOperationException("Raund müddəti ən azı 1 saat olmalıdır.");

            // Top-N films by IMDb rating (rated, non-deleted), ordered in SQL.
            var top = await _filmRepository
                .GetAll(predicate: f => f.ImdbRating != null)
                .OrderByDescending(f => f.ImdbRating)
                .Take(totalFilms)
                .ToListAsync();

            if (top.Count < 2)
                throw new InvalidOperationException("Turnir üçün kifayət qədər reytinqli film yoxdur.");

            // Bracket needs an even number of contestants — drop the lowest-rated if odd.
            if (top.Count % 2 != 0)
                top = top.Take(top.Count - 1).ToList();

            // Shuffle into random Round 1 matchups.
            var rng = new Random();
            var shuffled = top.OrderBy(_ => rng.Next()).ToList();

            var window = TimeSpan.FromHours(roundHours);
            var round1Duels = shuffled.Count / 2;

            var tournament = new Tournament
            {
                Name = string.IsNullOrWhiteSpace(dto.Name) ? $"Film Tournament — {now:MMMM yyyy}" : dto.Name!,
                StartDate = now,
                // Matchups are released in batches (DuelReleaseSchedule.DuelsPerBatch per window),
                // not all at once, so the bracket spans many windows — size the end date to the
                // full paced timeline (+2 windows of buffer) so it stays "active" throughout.
                EndDate = now.Add(TimeSpan.FromTicks(window.Ticks * (DuelReleaseSchedule.TotalBatches(round1Duels) + 2))),
                TotalFilms = shuffled.Count
            };

            await _tournamentRepository.AddAsync(tournament);
            await _tournamentRepository.SaveChangesAsync();

            var duels = new List<Duel>();
            for (int i = 0; i < shuffled.Count; i += 2)
            {
                var position = (i / 2) + 1;
                // Stagger activation: only DuelsPerBatch matchups open per window; the rest stay
                // queued (StartDate in the future) until their turn.
                var (start, end) = DuelReleaseSchedule.WindowFor(now, position, window);
                duels.Add(new Duel
                {
                    TournamentId = tournament.Id,
                    FilmAId = shuffled[i].Id,
                    FilmBId = shuffled[i + 1].Id,
                    RoundNumber = 1,
                    PositionInRound = position,
                    StartDate = start,
                    EndDate = end
                });
            }

            await _duelRepository.AddRangeAsync(duels);
            await _duelRepository.SaveChangesAsync();

            return MapToDto(tournament);
        }

        public async Task CancelAsync(Guid tournamentId)
        {
            var now = DateTime.UtcNow;

            var tournament = await _tournamentRepository.GetByIdAsync(tournamentId, enableTracking: true);
            if (tournament == null)
                throw new KeyNotFoundException("Turnir tapılmadı.");
            if (tournament.WinnerFilmId != null)
                throw new InvalidOperationException("Bu turnir artıq bitib.");
            if (tournament.EndDate < now)
                throw new InvalidOperationException("Bu turnir artıq aktiv deyil.");

            // Push EndDate strictly into the past so "active" checks (StartDate <= now <= EndDate)
            // fail — unresolved duels are intentionally left as-is (abandoned).
            tournament.EndDate = now.AddSeconds(-1);
            _tournamentRepository.Update(tournament);
            await _tournamentRepository.SaveChangesAsync();
        }

        public async Task DeleteAsync(Guid tournamentId)
        {
            var now = DateTime.UtcNow;

            var tournament = await _tournamentRepository.GetByIdAsync(tournamentId, enableTracking: true);
            if (tournament == null)
                throw new KeyNotFoundException("Turnir tapılmadı.");

            // A live tournament must be cancelled first — don't delete an in-progress bracket.
            if (tournament.WinnerFilmId == null && tournament.StartDate <= now && tournament.EndDate >= now)
                throw new InvalidOperationException("Aktiv turniri silmək olmaz. Əvvəlcə onu ləğv edin.");

            // Delete the duels explicitly first (their votes cascade via DuelVote → Duel),
            // then the tournament — so this doesn't depend on the Tournament → Duel cascade.
            var duels = await _duelRepository.GetAllAsync(
                predicate: d => d.TournamentId == tournamentId, enableTracking: true);
            if (duels.Any())
            {
                _duelRepository.DeleteRange(duels);
                await _duelRepository.SaveChangesAsync();
            }

            _tournamentRepository.Delete(tournament);
            await _tournamentRepository.SaveChangesAsync();
        }

        private static GetTournamentDto MapToDto(Tournament tournament)
        {
            return new GetTournamentDto(
                tournament.Id,
                tournament.Name,
                tournament.StartDate,
                tournament.EndDate,
                tournament.TotalFilms,
                tournament.WinnerFilmId,
                tournament.WinnerFilm?.Title
            );
        }
    }
}
