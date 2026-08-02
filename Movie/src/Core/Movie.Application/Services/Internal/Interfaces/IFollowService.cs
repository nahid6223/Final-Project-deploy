using System;
using System.Threading.Tasks;
using Movie.Application.Dtos.Common;
using Movie.Application.Dtos.User;

namespace Movie.Application.Services.Internal.Interfaces
{
    public interface IFollowService
    {
        Task FollowAsync(Guid followerId, Guid followingId);
        Task UnfollowAsync(Guid followerId, Guid followingId);

        /// <summary>True if <paramref name="followerId"/> follows <paramref name="followingId"/>.</summary>
        Task<bool> IsFollowingAsync(Guid followerId, Guid followingId);

        Task<int> GetFollowersCountAsync(Guid userId);
        Task<int> GetFollowingCountAsync(Guid userId);

        /// <summary>Users who follow <paramref name="userId"/>. `viewerId` fills IsFollowedByMe.</summary>
        Task<PagedResultDto<FollowUserDto>> GetFollowersAsync(Guid userId, Guid? viewerId, int page, int pageSize);

        /// <summary>Users that <paramref name="userId"/> follows. `viewerId` fills IsFollowedByMe.</summary>
        Task<PagedResultDto<FollowUserDto>> GetFollowingAsync(Guid userId, Guid? viewerId, int page, int pageSize);
    }
}
