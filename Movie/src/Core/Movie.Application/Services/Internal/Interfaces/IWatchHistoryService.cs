using Movie.Application.Dtos.WatchHistory;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Services.Internal.Interfaces
{
    public interface IWatchHistoryService
    {
        Task<List<GetWatchHistoryDto>> GetUserHistoryAsync(Guid userId);
        Task<GetWatchHistoryDto> CreateOrUpdateAsync(Guid userId, CreateWatchHistoryDto dto);
        Task<int> GetTotalWatchedMinutesAsync(Guid userId);
        Task<List<string>> GetWatchedDatesAsync(Guid userId, int days, DateTime? from = null, DateTime? to = null);
        Task<List<WatchedTitleDto>> GetWatchedOnAsync(Guid userId, DateTime date);
        Task<List<GenreStatDto>> GetGenreStatsAsync(Guid userId);
        Task<WatchSummaryDto> GetWatchSummaryAsync(Guid userId);
        Task<List<ContinueWatchingDto>> GetContinueWatchingAsync(Guid userId, int take = 20);

        /// <summary>Silently save playback position (PositionSeconds only; never IsCompleted/WatchCount).</summary>
        Task SaveProgressAsync(Guid userId, SaveProgressDto dto);

        /// <summary>Un-mark watched: IsCompleted=false + WatchCount=0, keeping the row and PositionSeconds.</summary>
        Task UnwatchAsync(Guid userId, UnwatchDto dto);

        /// <summary>Flip a single episode's watched state for the user. Returns the new IsCompleted.</summary>
        Task<bool> ToggleEpisodeAsync(Guid userId, Guid episodeId);

        /// <summary>Bulk mark/unmark every episode in a season for the user. Returns (Total, Watched).</summary>
        Task<BulkWatchStateDto> SetSeasonWatchedAsync(Guid userId, Guid seasonId, bool watched);

        /// <summary>Bulk mark/unmark every episode across all seasons of a series. Returns (Total, Watched).</summary>
        Task<BulkWatchStateDto> SetSeriesWatchedAsync(Guid userId, Guid seriesId, bool watched);

        /// <summary>Current aggregate watched state for a series (episode Total + completed Watched).</summary>
        Task<BulkWatchStateDto> GetSeriesWatchStateAsync(Guid userId, Guid seriesId);
    }
}
