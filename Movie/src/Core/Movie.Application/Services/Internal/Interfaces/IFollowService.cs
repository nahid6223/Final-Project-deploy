using System;
using System.Threading.Tasks;
using Movie.Application.Dtos.Common;
using Movie.Application.Dtos.User;

namespace Movie.Application.Services.Internal.Interfaces
{
    public interface IFollowService
    {
        /// <summary>
        /// Follow a user. Public profiles are followed instantly (Accepted);
        /// private profiles receive a Pending follow request that must be approved.
        /// Returns whether the outcome was "accepted" or "pending".
        /// </summary>
        Task<FollowResultDto> FollowAsync(Guid followerId, Guid followingId);

        /// <summary>Removes any follow OR pending request (also serves "cancel request").</summary>
        Task UnfollowAsync(Guid followerId, Guid followingId);

        /// <summary>True only if <paramref name="followerId"/> is an ACCEPTED follower of <paramref name="followingId"/>.</summary>
        Task<bool> IsFollowingAsync(Guid followerId, Guid followingId);

        /// <summary>True if <paramref name="followerId"/> has a PENDING request awaiting <paramref name="followingId"/>'s approval.</summary>
        Task<bool> HasPendingRequestAsync(Guid followerId, Guid followingId);

        /// <summary>Target approves a pending request → it becomes an accepted follow.</summary>
        Task AcceptRequestAsync(Guid targetUserId, Guid requesterId);

        /// <summary>Target rejects a pending request → it is removed (no follow created).</summary>
        Task RejectRequestAsync(Guid targetUserId, Guid requesterId);

        /// <summary>Pending follow requests awaiting <paramref name="userId"/>'s approval.</summary>
        Task<PagedResultDto<FollowRequestDto>> GetIncomingRequestsAsync(Guid userId, int page, int pageSize);

        /// <summary>Number of pending requests awaiting <paramref name="userId"/>'s approval.</summary>
        Task<int> GetPendingRequestCountAsync(Guid userId);

        Task<int> GetFollowersCountAsync(Guid userId);
        Task<int> GetFollowingCountAsync(Guid userId);

        /// <summary>Users who follow <paramref name="userId"/> (accepted only). `viewerId` fills IsFollowedByMe.</summary>
        Task<PagedResultDto<FollowUserDto>> GetFollowersAsync(Guid userId, Guid? viewerId, int page, int pageSize);

        /// <summary>Users that <paramref name="userId"/> follows (accepted only). `viewerId` fills IsFollowedByMe.</summary>
        Task<PagedResultDto<FollowUserDto>> GetFollowingAsync(Guid userId, Guid? viewerId, int page, int pageSize);
    }
}
