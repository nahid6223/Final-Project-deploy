using System.Threading.Tasks;

namespace Movie.Application.Services.Internal.Interfaces
{
    public interface IGroupBanJobService
    {
        /// <summary>Notify users whose bans have naturally expired (once each), so they
        /// know they can participate again. Run on a recurring schedule.</summary>
        Task NotifyExpiredBansAsync();
    }
}
