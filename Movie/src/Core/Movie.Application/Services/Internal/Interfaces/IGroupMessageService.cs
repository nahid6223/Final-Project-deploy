using System;
using System.Threading.Tasks;
using Movie.Application.Dtos.Common;
using Movie.Application.Dtos.Group;

namespace Movie.Application.Services.Internal.Interfaces
{
    public interface IGroupMessageService
    {
        /// <summary>Persist a message (sender must be a group member). Returns the stored DTO.</summary>
        Task<GetGroupMessageDto> SendAsync(Guid groupId, Guid senderId, SendGroupMessageDto dto);

        /// <summary>Paginated history, newest first. Viewer must be a group member.</summary>
        Task<PagedResultDto<GetGroupMessageDto>> GetHistoryAsync(Guid groupId, Guid viewerId, int page, int pageSize);

        /// <summary>Soft-delete a message. Sender may delete their own; Owner/Moderator any.
        /// Returns the affected message (so the hub can broadcast the deletion).</summary>
        Task<GetGroupMessageDto> DeleteAsync(Guid messageId, Guid userId);
    }
}
