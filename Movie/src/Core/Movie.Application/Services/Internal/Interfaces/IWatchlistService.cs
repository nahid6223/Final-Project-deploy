using Movie.Application.Dtos.Watchlist;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Services.Internal.Interfaces
{
    public interface IWatchlistService
    {
        Task AddFilmAsync(Guid userId, Guid filmId);
        Task RemoveFilmAsync(Guid userId, Guid filmId);
        Task<List<GetFilmWatchlistDto>> GetFilmWatchlistAsync(Guid userId);

        Task AddSeriesAsync(Guid userId, Guid seriesId);
        Task RemoveSeriesAsync(Guid userId, Guid seriesId);
        Task<List<GetSeriesWatchlistDto>> GetSeriesWatchlistAsync(Guid userId);
    }
}
