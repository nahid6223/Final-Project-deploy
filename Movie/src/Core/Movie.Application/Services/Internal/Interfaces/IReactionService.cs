using Movie.Application.Dtos.Reaction;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Services.Internal.Interfaces
{
    public interface IReactionService
    {
        Task<GetReactionSummaryDto> ReactToPostAsync(Guid postId, Guid userId, AddReactionDto dto);
        Task RemovePostReactionAsync(Guid postId, Guid userId);
        Task<GetReactionSummaryDto> GetPostReactionsAsync(Guid postId, Guid? requestingUserId);

        Task<GetReactionSummaryDto> ReactToCommentAsync(Guid commentId, Guid userId, AddReactionDto dto);
        Task RemoveCommentReactionAsync(Guid commentId, Guid userId);
        Task<GetReactionSummaryDto> GetCommentReactionsAsync(Guid commentId, Guid? requestingUserId);
    }
}
