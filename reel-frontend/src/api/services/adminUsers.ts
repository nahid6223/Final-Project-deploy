import api from '../axiosConfig';
import type { PagedResult, AdminUserListItemDto, Guid } from '@/types/api';

export const adminUsersService = {
  list: (params: { search?: string; page?: number; pageSize?: number } = {}) =>
    api.get<PagedResult<AdminUserListItemDto>>('/admin/users', { params }).then((r) => r.data),
  // Admin-only on the server (403 otherwise).
  setModerator: (userId: Guid, isModerator: boolean) =>
    api.put(`/admin/users/${userId}/moderator`, { isModerator }).then((r) => r.data),
  // Admin + Moderator: force-deactivate (no target password).
  deactivate: (userId: Guid) => api.post(`/admin/users/${userId}/deactivate`).then((r) => r.data),
};
