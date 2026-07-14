using Microsoft.AspNetCore.Identity;
using Movie.Application.Dtos.Search;
using Movie.Application.Services.Internal.Interfaces;
using Movie.Domain.Interfaces.Repositories;
using Movie.Domain.Models.Identity;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Services.Internal.Implementations
{
    public class SearchService : ISearchService
    {
        private readonly IFilmRepository _filmRepository;
        private readonly ISeriesRepository _seriesRepository;
        private readonly UserManager<AppUser> _userManager;

        public SearchService(
            IFilmRepository filmRepository,
            ISeriesRepository seriesRepository,
            UserManager<AppUser> userManager)
        {
            _filmRepository = filmRepository;
            _seriesRepository = seriesRepository;
            _userManager = userManager;
        }

        public async Task<SearchResultDto> SearchAsync(string query)
        {
            if (string.IsNullOrWhiteSpace(query))
                return new SearchResultDto(new(), new(), new());

            var films = await _filmRepository.GetAllAsync(
                predicate: f => f.Title.Contains(query));

            var series = await _seriesRepository.GetAllAsync(
                predicate: s => s.Title.Contains(query));

            var users = _userManager.Users
                .Where(u => u.UserName != null && u.UserName.Contains(query))
                .ToList();

            return new SearchResultDto(
                films.Select(f => new FilmSearchItemDto(f.Id, f.Title, f.PosterUrl)).ToList(),
                series.Select(s => new SeriesSearchItemDto(s.Id, s.Title, s.PosterUrl)).ToList(),
                users.Select(u => new UserSearchItemDto(u.Id, u.UserName!, u.ProfilePictureUrl)).ToList()
            );
        }
    }
}
