using Movie.Domain.Interfaces.Repositories.Generics;
using Movie.Domain.Models.Social;

namespace Movie.Domain.Interfaces.Repositories
{
    public interface IChannelRepository : IRepository<Channel> { }
    public interface IChannelPostRepository : IRepository<ChannelPost> { }
    public interface IChannelReactionRepository : IRepository<ChannelReaction> { }
    public interface IChannelSubscriptionRepository : IRepository<ChannelSubscription> { }
}
