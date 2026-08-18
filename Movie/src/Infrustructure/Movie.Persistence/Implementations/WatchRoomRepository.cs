using Movie.Domain.Interfaces.Repositories;
using Movie.Domain.Models.Social;
using Movie.Persistence.Contexts;
using Movie.Persistence.Implementations.Generics;

namespace Movie.Persistence.Implementations
{
    public class WatchRoomRepository : Repository<WatchRoom>, IWatchRoomRepository
    {
        public WatchRoomRepository(AppDbContext context) : base(context) { }
    }
}
