using System;
using System.Threading.Tasks;
using Movie.Application.Dtos.Common;
using Movie.Application.Dtos.Group;

namespace Movie.Application.Services.Internal.Interfaces
{
    public interface IGroupService
    {
        Task<PagedResultDto<GetGroupDto>> GetPublicAsync(Guid? viewerId, string? search, int page, int pageSize);
        Task<GetGroupDto> GetByIdAsync(Guid id, Guid? viewerId);
        Task<GetGroupDto> CreateAsync(Guid ownerId, CreateGroupDto dto);
        Task<GetGroupDto> UpdateAsync(Guid id, Guid userId, UpdateGroupDto dto);
        Task DeleteAsync(Guid id, Guid userId);

        Task JoinPublicAsync(Guid groupId, Guid userId);
        Task<GetGroupDto> JoinByInviteAsync(string code, Guid userId);

        Task<GroupInviteDto> GetInviteAsync(Guid groupId, Guid userId);
        Task<GroupInviteDto> RegenerateInviteAsync(Guid groupId, Guid userId);
    }
}
