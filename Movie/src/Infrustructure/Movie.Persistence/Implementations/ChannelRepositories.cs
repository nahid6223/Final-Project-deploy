using Movie.Domain.Interfaces.Repositories;
using Movie.Domain.Models.Social;
using Movie.Persistence.Contexts;
using Movie.Persistence.Implementations.Generics;

namespace Movie.Persistence.Implementations
{
    public class ChannelRepository : Repository<Channel>, IChannelRepository
    {
        public ChannelRepository(AppDbContext context) : base(context) { }
    }

    public class ChannelPostRepository : Repository<ChannelPost>, IChannelPostRepository
    {
        public ChannelPostRepository(AppDbContext context) : base(context) { }
    }

    public class ChannelReactionRepository : Repository<ChannelReaction>, IChannelReactionRepository
    {
        public ChannelReactionRepository(AppDbContext context) : base(context) { }
    }

    public class ChannelSubscriptionRepository : Repository<ChannelSubscription>, IChannelSubscriptionRepository
    {
        public ChannelSubscriptionRepository(AppDbContext context) : base(context) { }
    }
}
