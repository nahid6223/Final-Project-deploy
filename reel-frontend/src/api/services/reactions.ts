import api from '../axiosConfig';
import type { GetReactionSummaryDto, AddReactionDto, Guid } from '@/types/api';

export const reactionsService = {
  forPost: (postId: Guid) => api.get<GetReactionSummaryDto>(`/posts/${postId}/reactions`).then((r) => r.data),
  reactToPost: (postId: Guid, dto: AddReactionDto) =>
    api.post(`/posts/${postId}/reactions`, dto).then((r) => r.data),
  removePostReaction: (postId: Guid) => api.delete(`/posts/${postId}/reactions`).then((r) => r.data),

  forComment: (commentId: Guid) =>
    api.get<GetReactionSummaryDto>(`/comments/${commentId}/reactions`).then((r) => r.data),
  reactToComment: (commentId: Guid, dto: AddReactionDto) =>
    api.post(`/comments/${commentId}/reactions`, dto).then((r) => r.data),
  removeCommentReaction: (commentId: Guid) =>
    api.delete(`/comments/${commentId}/reactions`).then((r) => r.data),
};
