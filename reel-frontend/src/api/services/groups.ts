import api from '../axiosConfig';
import type {
  PagedResult,
  GetGroupDto,
  CreateGroupDto,
  UpdateGroupDto,
  GetGroupMemberDto,
  UpdateGroupMemberRoleDto,
  GetGroupPostDto,
  CreateGroupPostDto,
  UpdateGroupPostDto,
  GetGroupCommentDto,
  CreateGroupCommentDto,
  Guid,
} from '@/types/api';

export const groupsService = {
  list: (params: { page?: number; pageSize?: number } = {}) =>
    api.get<PagedResult<GetGroupDto>>('/Groups', { params }).then((r) => r.data),
  get: (id: Guid) => api.get<GetGroupDto>(`/Groups/${id}`).then((r) => r.data),
  // createdByUserId must be supplied from the JWT by the caller
  create: (dto: CreateGroupDto) => api.post<GetGroupDto>('/Groups', dto).then((r) => r.data),
  update: (id: Guid, dto: UpdateGroupDto) => api.put<GetGroupDto>(`/Groups/${id}`, dto).then((r) => r.data),
  remove: (id: Guid) => api.delete(`/Groups/${id}`).then((r) => r.data),
};

export const groupMembersService = {
  list: (groupId: Guid) => api.get<GetGroupMemberDto[]>('/GroupMembers', { params: { groupId } }).then((r) => r.data),
  join: (groupId: Guid) => api.post('/GroupMembers/join', null, { params: { groupId } }).then((r) => r.data),
  leave: (groupId: Guid) => api.delete('/GroupMembers/leave', { params: { groupId } }).then((r) => r.data),
  updateRole: (groupId: Guid, targetUserId: Guid, dto: UpdateGroupMemberRoleDto) =>
    api.put(`/GroupMembers/${targetUserId}/role`, dto, { params: { groupId } }).then((r) => r.data),
};

export const groupPostsService = {
  list: (groupId: Guid) => api.get<GetGroupPostDto[]>(`/groups/${groupId}/posts`).then((r) => r.data),
  get: (groupId: Guid, postId: Guid) =>
    api.get<GetGroupPostDto>(`/groups/${groupId}/posts/${postId}`).then((r) => r.data),
  create: (groupId: Guid, dto: CreateGroupPostDto) =>
    api.post<GetGroupPostDto>(`/groups/${groupId}/posts`, dto).then((r) => r.data),
  update: (groupId: Guid, postId: Guid, dto: UpdateGroupPostDto) =>
    api.put<GetGroupPostDto>(`/groups/${groupId}/posts/${postId}`, dto).then((r) => r.data),
  remove: (groupId: Guid, postId: Guid) => api.delete(`/groups/${groupId}/posts/${postId}`).then((r) => r.data),
};

export const groupCommentsService = {
  list: (postId: Guid) => api.get<GetGroupCommentDto[]>(`/posts/${postId}/comments`).then((r) => r.data),
  create: (postId: Guid, dto: CreateGroupCommentDto) =>
    api.post<GetGroupCommentDto>(`/posts/${postId}/comments`, dto).then((r) => r.data),
  remove: (postId: Guid, commentId: Guid) =>
    api.delete(`/posts/${postId}/comments/${commentId}`).then((r) => r.data),
};
