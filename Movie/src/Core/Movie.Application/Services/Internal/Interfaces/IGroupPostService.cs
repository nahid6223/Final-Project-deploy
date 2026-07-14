using Movie.Application.Dtos.GroupPost;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Services.Internal.Interfaces
{
    public interface IGroupPostService
    {
        Task<List<GetGroupPostDto>> GetByGroupAsync(Guid groupId);
        Task<GetGroupPostDto> GetByIdAsync(Guid postId);
        Task<GetGroupPostDto> CreateAsync(Guid groupId, Guid userId, CreateGroupPostDto dto);
        Task<GetGroupPostDto> UpdateAsync(Guid postId, Guid requestingUserId, UpdateGroupPostDto dto);
        Task DeleteAsync(Guid postId, Guid requestingUserId);
    }
}
