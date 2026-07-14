using Movie.Application.Dtos.GroupComment;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Services.Internal.Interfaces
{
    public interface IGroupCommentService
    {
        Task<List<GetGroupCommentDto>> GetByPostAsync(Guid postId);
        Task<GetGroupCommentDto> CreateAsync(Guid postId, Guid userId, CreateGroupCommentDto dto);
        Task DeleteAsync(Guid commentId, Guid requestingUserId);
    }
}
