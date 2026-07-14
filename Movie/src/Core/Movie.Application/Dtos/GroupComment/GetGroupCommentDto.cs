using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.GroupComment
{
    public record GetGroupCommentDto(
    Guid Id,
    Guid GroupPostId,
    Guid UserId,
    string Username,
    string? ProfilePictureUrl,
    string Content,
    int ReactionCount,
    DateTime CreatedAt
);
}
