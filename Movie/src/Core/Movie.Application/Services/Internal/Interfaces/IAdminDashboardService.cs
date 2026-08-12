using System.Collections.Generic;
using System.Threading.Tasks;
using Movie.Application.Dtos.Admin;

namespace Movie.Application.Services.Internal.Interfaces
{
    /// <summary>
    /// Read-only analytics for the admin dashboard, aggregated from real DB data
    /// (Users, Films, Series, WatchHistory, genres). Results are cached in Redis with a
    /// short TTL (dashboards don't need to be real-time).
    /// </summary>
    public interface IAdminDashboardService
    {
        Task<DashboardStatsDto> GetStatsAsync();
        Task<List<UserGrowthPointDto>> GetUserGrowthAsync(int days);
        Task<SubscriptionDistributionDto> GetSubscriptionDistributionAsync();
        Task<List<GenrePopularityItemDto>> GetGenrePopularityAsync(int take);
        Task<List<RecentUserDto>> GetRecentUsersAsync(int take);
        Task<List<RecentContentDto>> GetRecentContentAsync(int take);
        Task<List<RecentSubscriptionDto>> GetRecentSubscriptionsAsync(int take);
        Task<MrrDto> GetMrrAsync(int days);
    }
}
