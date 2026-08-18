using System.Threading.Tasks;

namespace Movie.Application.Services.Internal.Interfaces
{
    /// <summary>Recurring Hangfire job: deactivates stale (24h idle) and orphaned (zero connected
    /// participants) watch rooms that OnDisconnectedAsync failed to clean up.</summary>
    public interface IWatchRoomCleanupJobService
    {
        Task CleanupStaleRoomsAsync();
    }
}
