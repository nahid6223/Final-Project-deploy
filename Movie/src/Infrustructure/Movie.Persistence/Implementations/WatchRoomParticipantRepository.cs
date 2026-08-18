using Movie.Domain.Interfaces.Repositories;
using Movie.Domain.Models.Social;
using Movie.Persistence.Contexts;
using Movie.Persistence.Implementations.Generics;

namespace Movie.Persistence.Implementations
{
    public class WatchRoomParticipantRepository : Repository<WatchRoomParticipant>, IWatchRoomParticipantRepository
    {
        public WatchRoomParticipantRepository(AppDbContext context) : base(context) { }
    }
}
