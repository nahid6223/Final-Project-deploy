using Movie.Domain.Enums;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.GroupPost
{
    public record GetGroupPostDto(
    Guid Id,
    Guid GroupId,
    Guid UserId,
    string Username,
    string? ProfilePictureUrl,
    string? Content,
    string? MediaUrl,
    MediaType? MediaType,
    int CommentCount,
    int ReactionCount,
    DateTime CreatedAt
);
}
