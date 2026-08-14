using Microsoft.EntityFrameworkCore;
using Movie.Application.Dtos.Home;
using Movie.Application.Services.Internal.Interfaces;
using Movie.Domain.Interfaces.Repositories;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace Movie.Application.Services.Internal.Implementations
{
    public class HomeService : IHomeService
    {
        private readonly IFilmRepository _filmRepository;
        private readonly ISeriesRepository _seriesRepository;

        public HomeService(IFilmRepository filmRepository, ISeriesRepository seriesRepository)
        {
            _filmRepository = filmRepository;
            _seriesRepository = seriesRepository;
        }

        public async Task<List<UpcomingContentDto>> GetUpcomingAsync(int take = 10)
        {
            var now = DateTime.UtcNow;

            // Project to the DTO in SQL — we only need a handful of columns, not the full
            // Film/Series graphs. Cap each side at `take` before merging so neither query
            // can return more rows than the combined result could ever use.
            var films = await _filmRepository
                .GetAll(f => f.ReleaseDate > now)
                .OrderBy(f => f.ReleaseDate)
                .Take(take)
                .Select(f => new UpcomingContentDto(f.Id, f.Title, f.PosterUrl, f.ReleaseDate, "Film"))
                .ToListAsync();

            var series = await _seriesRepository
                .GetAll(s => s.ReleaseDate > now)
                .OrderBy(s => s.ReleaseDate)
                .Take(take)
                .Select(s => new UpcomingContentDto(s.Id, s.Title, s.PosterUrl, s.ReleaseDate, "Series"))
                .ToListAsync();

            // Merge the two already-sorted lists and keep the soonest `take` overall.
            return films
                .Concat(series)
                .OrderBy(x => x.ReleaseDate)
                .Take(take)
                .ToList();
        }
    }
}
