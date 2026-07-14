using Movie.Application.Dtos.Reaction;
using Movie.Application.Services.Internal.Interfaces;
using Movie.Domain.Enums;
using Movie.Domain.Interfaces.Repositories;
using Movie.Domain.Models.Social;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Services.Internal.Implementations
{
    public class ReactionService : IReactionService
    {
        private readonly IPostReactionRepository _postReactionRepository;
        private readonly ICommentReactionRepository _commentReactionRepository;

        public ReactionService(
            IPostReactionRepository postReactionRepository,
            ICommentReactionRepository commentReactionRepository)
        {
            _postReactionRepository = postReactionRepository;
            _commentReactionRepository = commentReactionRepository;
        }

        public async Task<GetReactionSummaryDto> ReactToPostAsync(Guid postId, Guid userId, AddReactionDto dto)
        {
            var existing = await _postReactionRepository.GetAsync(
                r => r.GroupPostId == postId && r.UserId == userId,
                enableTracking: true);

            if (existing is null)
            {
                var reaction = new PostReaction
                {
                    GroupPostId = postId,
                    UserId = userId,
                    Type = dto.Type
                };
                await _postReactionRepository.AddAsync(reaction);
            }
            else
            {
                existing.Type = dto.Type;
                _postReactionRepository.Update(existing);
            }

            await _postReactionRepository.SaveChangesAsync();

            return await GetPostReactionsAsync(postId, userId);
        }

        public async Task RemovePostReactionAsync(Guid postId, Guid userId)
        {
            var existing = await _postReactionRepository.GetAsync(
                r => r.GroupPostId == postId && r.UserId == userId,
                enableTracking: true);

            if (existing is null)
                throw new KeyNotFoundException("Reaksiya tapılmadı.");

            _postReactionRepository.Delete(existing);
            await _postReactionRepository.SaveChangesAsync();
        }

        public async Task<GetReactionSummaryDto> GetPostReactionsAsync(Guid postId, Guid? requestingUserId)
        {
            var reactions = await _postReactionRepository.GetAllAsync(r => r.GroupPostId == postId, enableTracking: false);

            var counts = reactions
                .GroupBy(r => r.Type)
                .ToDictionary(g => g.Key, g => g.Count());

            ReactionType? myReaction = requestingUserId != null
                ? reactions.FirstOrDefault(r => r.UserId == requestingUserId)?.Type
                : null;

            return new GetReactionSummaryDto(counts, myReaction);
        }

        public async Task<GetReactionSummaryDto> ReactToCommentAsync(Guid commentId, Guid userId, AddReactionDto dto)
        {
            var existing = await _commentReactionRepository.GetAsync(
                r => r.GroupCommentId == commentId && r.UserId == userId,
                enableTracking: true);

            if (existing is null)
            {
                var reaction = new CommentReaction
                {
                    GroupCommentId = commentId,
                    UserId = userId,
                    Type = dto.Type
                };
                await _commentReactionRepository.AddAsync(reaction);
            }
            else
            {
                existing.Type = dto.Type;
                _commentReactionRepository.Update(existing);
            }

            await _commentReactionRepository.SaveChangesAsync();

            return await GetCommentReactionsAsync(commentId, userId);
        }

        public async Task RemoveCommentReactionAsync(Guid commentId, Guid userId)
        {
            var existing = await _commentReactionRepository.GetAsync(
                r => r.GroupCommentId == commentId && r.UserId == userId,
                enableTracking: true);

            if (existing is null)
                throw new KeyNotFoundException("Reaksiya tapılmadı.");

            _commentReactionRepository.Delete(existing);
            await _commentReactionRepository.SaveChangesAsync();
        }

        public async Task<GetReactionSummaryDto> GetCommentReactionsAsync(Guid commentId, Guid? requestingUserId)
        {
            var reactions = await _commentReactionRepository.GetAllAsync(r => r.GroupCommentId == commentId, enableTracking: false);

            var counts = reactions
                .GroupBy(r => r.Type)
                .ToDictionary(g => g.Key, g => g.Count());

            ReactionType? myReaction = requestingUserId != null
                ? reactions.FirstOrDefault(r => r.UserId == requestingUserId)?.Type
                : null;

            return new GetReactionSummaryDto(counts, myReaction);
        }
    }
}
