using Microsoft.EntityFrameworkCore;
using Movie.Application.Dtos.Watchlist;
using Movie.Application.Services.Internal.Interfaces;
using Movie.Domain.Interfaces.Repositories;
using Movie.Domain.Models.Content;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Services.Internal.Implementations
{
    public class WatchlistService : IWatchlistService
    {
        private readonly IFilmWatchlistRepository _filmWatchlistRepository;
        private readonly ISeriesWatchlistRepository _seriesWatchlistRepository;
        private readonly IWatchHistoryRepository _watchHistoryRepository;
        private readonly IQuestService _questService;

        public WatchlistService(
            IFilmWatchlistRepository filmWatchlistRepository,
            ISeriesWatchlistRepository seriesWatchlistRepository,
            IWatchHistoryRepository watchHistoryRepository,
            IQuestService questService)
        {
            _filmWatchlistRepository = filmWatchlistRepository;
            _seriesWatchlistRepository = seriesWatchlistRepository;
            _watchHistoryRepository = watchHistoryRepository;
            _questService = questService;
        }

        public async Task AddFilmAsync(Guid userId, Guid filmId)
        {
            var alreadyWatched = await _watchHistoryRepository.AnyAsync(
                w => w.UserId == userId && w.FilmId == filmId && w.IsCompleted);

            if (alreadyWatched)
                throw new InvalidOperationException("Siz bu filmi artıq izləmisiniz, izləmə siyahısına əlavə edə bilməzsiniz.");

            var exists = await _filmWatchlistRepository.AnyAsync(w => w.UserId == userId && w.FilmId == filmId);
            if (exists)
                throw new InvalidOperationException("Bu film artıq izləmə siyahınızdadır.");

            await _filmWatchlistRepository.AddAsync(new FilmWatchlist { UserId = userId, FilmId = filmId });
            await _filmWatchlistRepository.SaveChangesAsync();

            await _questService.EvaluateAsync(userId, Movie.Domain.Enums.QuestTriggerType.FirstWatchlist);
        }

        public async Task RemoveFilmAsync(Guid userId, Guid filmId)
        {
            var item = await _filmWatchlistRepository.GetAsync(
                w => w.UserId == userId && w.FilmId == filmId, enableTracking: true);

            if (item == null)
                throw new KeyNotFoundException("Bu film izləmə siyahınızda tapılmadı.");

            _filmWatchlistRepository.Delete(item);
            await _filmWatchlistRepository.SaveChangesAsync();
        }

        public async Task<List<GetFilmWatchlistDto>> GetFilmWatchlistAsync(Guid userId)
        {
            var items = await _filmWatchlistRepository.GetAllAsync(
                predicate: w => w.UserId == userId,
                include: q => q.Include(w => w.Film));

            return items
                .OrderByDescending(w => w.CreatedAt)
                .Select(w => new GetFilmWatchlistDto(
                    w.FilmId, w.Film.Title, w.Film.PosterUrl, w.Film.ImdbRating, w.CreatedAt))
                .ToList();
        }

        public async Task AddSeriesAsync(Guid userId, Guid seriesId)
        {
            var alreadyWatched = await _watchHistoryRepository.AnyAsync(
                w => w.UserId == userId && w.IsCompleted &&
                     w.Episode != null && w.Episode.Season.SeriesId == seriesId);

            if (alreadyWatched)
                throw new InvalidOperationException("Siz bu serialı artıq izləməyə başlamısınız, izləmə siyahısına əlavə edə bilməzsiniz.");

            var exists = await _seriesWatchlistRepository.AnyAsync(w => w.UserId == userId && w.SeriesId == seriesId);
            if (exists)
                throw new InvalidOperationException("Bu serial artıq izləmə siyahınızdadır.");

            await _seriesWatchlistRepository.AddAsync(new SeriesWatchlist { UserId = userId, SeriesId = seriesId });
            await _seriesWatchlistRepository.SaveChangesAsync();

            await _questService.EvaluateAsync(userId, Movie.Domain.Enums.QuestTriggerType.FirstWatchlist);
        }

        public async Task RemoveSeriesAsync(Guid userId, Guid seriesId)
        {
            var item = await _seriesWatchlistRepository.GetAsync(
                w => w.UserId == userId && w.SeriesId == seriesId, enableTracking: true);

            if (item == null)
                throw new KeyNotFoundException("Bu serial izləmə siyahınızda tapılmadı.");

            _seriesWatchlistRepository.Delete(item);
            await _seriesWatchlistRepository.SaveChangesAsync();
        }

        public async Task<List<GetSeriesWatchlistDto>> GetSeriesWatchlistAsync(Guid userId)
        {
            var items = await _seriesWatchlistRepository.GetAllAsync(
                predicate: w => w.UserId == userId,
                include: q => q.Include(w => w.Series));

            return items
                .OrderByDescending(w => w.CreatedAt)
                .Select(w => new GetSeriesWatchlistDto(
                    w.SeriesId, w.Series.Title, w.Series.PosterUrl, w.Series.ImdbRating, w.CreatedAt))
                .ToList();
        }
    }
}
