using Microsoft.EntityFrameworkCore;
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

        public TournamentService(ITournamentRepository tournamentRepository)
        {
            _tournamentRepository = tournamentRepository;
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
