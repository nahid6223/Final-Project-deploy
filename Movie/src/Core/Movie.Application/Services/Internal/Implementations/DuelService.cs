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

        public DuelService(IDuelRepository duelRepository, IDuelVoteRepository duelVoteRepository)
        {
            _duelRepository = duelRepository;
            _duelVoteRepository = duelVoteRepository;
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
