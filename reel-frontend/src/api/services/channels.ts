import api from '../axiosConfig';
import type {
  GetChannelDto,
  CreateChannelDto,
  GetChannelPostDto,
  CreateChannelPostDto,
  PagedResult,
  Guid,
} from '@/types/api';
import type { ReactionType } from '@/types/enums';

export const channelsService = {
  list: (search?: string) =>
    api.get<GetChannelDto[]>('/Channels', { params: search ? { search } : undefined }).then((r) => r.data),
  get: (id: Guid) => api.get<GetChannelDto>(`/Channels/${id}`).then((r) => r.data),
  pending: () => api.get<GetChannelDto[]>('/Channels/pending').then((r) => r.data),
  propose: (dto: CreateChannelDto) => api.post<GetChannelDto>('/Channels', dto).then((r) => r.data),
  approve: (id: Guid) => api.post(`/Channels/${id}/approve`).then((r) => r.data),
  reject: (id: Guid) => api.post(`/Channels/${id}/reject`).then((r) => r.data),
  recommend: (id: Guid) => api.put(`/Channels/${id}/recommend`).then((r) => r.data),
  subscribe: (id: Guid) => api.post(`/Channels/${id}/subscribe`).then((r) => r.data),
  unsubscribe: (id: Guid) => api.delete(`/Channels/${id}/subscribe`).then((r) => r.data),
  posts: (id: Guid, params: { page?: number; pageSize?: number } = {}) =>
    api.get<PagedResult<GetChannelPostDto>>(`/Channels/${id}/posts`, { params }).then((r) => r.data),
  createPost: (id: Guid, dto: CreateChannelPostDto) =>
    api.post<GetChannelPostDto>(`/Channels/${id}/posts`, dto).then((r) => r.data),
  deletePost: (postId: Guid) => api.delete(`/ChannelPosts/${postId}`).then((r) => r.data),
  react: (postId: Guid, type: ReactionType) =>
    api.post(`/ChannelPosts/${postId}/react`, { type }).then((r) => r.data),
  unreact: (postId: Guid) => api.delete(`/ChannelPosts/${postId}/react`).then((r) => r.data),
};
