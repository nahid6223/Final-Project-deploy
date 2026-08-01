using Microsoft.EntityFrameworkCore;
using Movie.Application.Dtos.Duel;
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
    public class DuelService : IDuelService
    {
        private readonly IDuelRepository _duelRepository;
        private readonly IDuelVoteRepository _duelVoteRepository;
        private readonly IFilmRepository _filmRepository;

        public DuelService(IDuelRepository duelRepository, IDuelVoteRepository duelVoteRepository, IFilmRepository filmRepository)
        {
            _duelRepository = duelRepository;
            _duelVoteRepository = duelVoteRepository;
            _filmRepository = filmRepository;
        }

        public async Task<List<GetDuelDto>> GetByTournamentAsync(Guid tournamentId)
        {
            var duels = await _duelRepository.GetAllAsync(
                predicate: d => d.TournamentId == tournamentId,
                include: q => q.Include(d => d.FilmA).Include(d => d.FilmB).Include(d => d.Votes));

            return duels.Select(MapToDto).ToList();
        }

        public async Task<List<GetDuelDto>> GetActiveTodayAsync(Guid tournamentId)
        {
            var today = DateTime.UtcNow;

            var duels = await _duelRepository.GetAllAsync(
                predicate: d => d.TournamentId == tournamentId
                    && d.StartDate <= today
                    && d.EndDate >= today
                    && d.WinnerFilmId == null,
                include: q => q.Include(d => d.FilmA).Include(d => d.FilmB).Include(d => d.Votes));

            return duels.Select(MapToDto).ToList();
        }

        public async Task<GetDuelDto> CreateAsync(CreateDuelDto dto)
        {
            var duel = new Duel
            {
                TournamentId = dto.TournamentId,
                FilmAId = dto.FilmAId,
                FilmBId = dto.FilmBId,
                RoundNumber = dto.RoundNumber,
                PositionInRound = dto.PositionInRound,
                StartDate = dto.StartDate,
                EndDate = dto.EndDate
            };

            await _duelRepository.AddAsync(duel);
            await _duelRepository.SaveChangesAsync();

            var created = await _duelRepository.GetByIdAsync(
                duel.Id,
                include: q => q.Include(d => d.FilmA).Include(d => d.FilmB).Include(d => d.Votes));

            return MapToDto(created!);
        }

        public async Task VoteAsync(Guid userId, CreateDuelVoteDto dto)
        {
            // Qayda: (DuelId, UserId) unique — bir istifadəçi bir dueldə bir dəfə səs verə bilər
            var alreadyVoted = await _duelVoteRepository.AnyAsync(
                v => v.DuelId == dto.DuelId && v.UserId == userId);

            if (alreadyVoted)
                throw new InvalidOperationException("Siz artıq bu dueldə səs vermisiniz.");

            var duel = await _duelRepository.GetByIdAsync(dto.DuelId);
            if (duel == null)
                throw new KeyNotFoundException("Duel tapılmadı.");

            if (duel.WinnerFilmId != null)
                throw new InvalidOperationException("Bu duel artıq bitib.");

            if (dto.VotedFilmId != duel.FilmAId && dto.VotedFilmId != duel.FilmBId)
                throw new InvalidOperationException("Səs verdiyiniz film bu duelə aid deyil.");

            var vote = new DuelVote
            {
                DuelId = dto.DuelId,
                UserId = userId,
                VotedFilmId = dto.VotedFilmId
            };

            await _duelVoteRepository.AddAsync(vote);
            await _duelVoteRepository.SaveChangesAsync();
        }

        public async Task<List<Guid>> GetMyVotedDuelIdsAsync(Guid userId, Guid tournamentId)
        {
            var votes = await _duelVoteRepository.GetAllAsync(
                predicate: v => v.UserId == userId && v.Duel.TournamentId == tournamentId);

            return votes.Select(v => v.DuelId).Distinct().ToList();
        }

        public async Task<GetDuelDto> UpdateMatchupAsync(Guid duelId, UpdateDuelMatchupDto dto)
        {
            var target = await _duelRepository.GetByIdAsync(
                duelId,
                include: q => q.Include(d => d.Votes),
                enableTracking: true);

            if (target == null)
                throw new KeyNotFoundException("Duel tapılmadı.");

            EnsureMatchupEditable(target);

            var originalA = target.FilmAId;
            var originalB = target.FilmBId;
            var newAId = dto.FilmAId ?? originalA;
            var newBId = dto.FilmBId ?? originalB;

            if (newAId == newBId)
                throw new InvalidOperationException("Bir film özü ilə qarşılaşa bilməz.");

            // Nothing actually changed.
            if (newAId == originalA && newBId == originalB)
                return MapToDto((await ReloadWithFilms(duelId))!);

            // The rest of Round 1 (tracked). If a chosen film is already placed in one of these,
            // we SWAP positions — the film currently in the target slot moves into the vacated
            // slot — rather than rejecting it as a duplicate.
            var otherRound1 = await _duelRepository.GetAllAsync(
                predicate: d => d.TournamentId == target.TournamentId && d.RoundNumber == 1 && d.Id != duelId,
                include: q => q.Include(d => d.Votes),
                enableTracking: true);

            if (newAId != originalA)
                await PlaceOrSwapAsync(target, isSideA: true, newFilmId: newAId, displacedFilmId: originalA, otherRound1);
            if (newBId != originalB)
                await PlaceOrSwapAsync(target, isSideA: false, newFilmId: newBId, displacedFilmId: originalB, otherRound1);

            _duelRepository.Update(target);
            await _duelRepository.SaveChangesAsync();

            return MapToDto((await ReloadWithFilms(duelId))!);
        }

        // Set the target's chosen side to `newFilmId`. If that film is already placed in another
        // Round 1 matchup, swap: move the displaced film (the one currently in the target slot)
        // into that source slot. Otherwise it's a brand-new film — just validate it exists.
        private async Task PlaceOrSwapAsync(Duel target, bool isSideA, Guid newFilmId, Guid displacedFilmId, List<Duel> otherRound1)
        {
            var source = otherRound1.FirstOrDefault(d => d.FilmAId == newFilmId || d.FilmBId == newFilmId);

            if (source != null)
            {
                // Swapping touches the source matchup too — it must also be editable.
                EnsureMatchupEditable(source);

                if (source.FilmAId == newFilmId) source.FilmAId = displacedFilmId;
                else source.FilmBId = displacedFilmId;

                _duelRepository.Update(source);
            }
            else if (!await _filmRepository.AnyAsync(f => f.Id == newFilmId))
            {
                throw new KeyNotFoundException("Seçilən film tapılmadı.");
            }

            if (isSideA) target.FilmAId = newFilmId;
            else target.FilmBId = newFilmId;
        }

        private static void EnsureMatchupEditable(Duel duel)
        {
            if (duel.RoundNumber != 1)
                throw new InvalidOperationException("Yalnız 1-ci raundun cütləşmələri dəyişdirilə bilər.");
            if (duel.WinnerFilmId != null)
                throw new InvalidOperationException("Bu duel artıq bitib.");
            if (duel.Votes != null && duel.Votes.Any())
                throw new InvalidOperationException("Səsvermə başlayıb — bu cütləşmə artıq dəyişdirilə bilməz.");
        }

        private Task<Duel?> ReloadWithFilms(Guid duelId) =>
            _duelRepository.GetByIdAsync(
                duelId,
                include: q => q.Include(d => d.FilmA).Include(d => d.FilmB).Include(d => d.Votes));

        private static GetDuelDto MapToDto(Duel duel)
        {
            var votesForA = duel.Votes?.Count(v => v.VotedFilmId == duel.FilmAId) ?? 0;
            var votesForB = duel.Votes?.Count(v => v.VotedFilmId == duel.FilmBId) ?? 0;

            return new GetDuelDto(
                duel.Id,
                duel.TournamentId,
                duel.FilmAId,
                duel.FilmA?.Title ?? string.Empty,
                votesForA,
                duel.FilmBId,
                duel.FilmB?.Title ?? string.Empty,
                votesForB,
                duel.RoundNumber,
                duel.PositionInRound,
                duel.StartDate,
                duel.EndDate,
                duel.WinnerFilmId
            );
        }
    }
}
