import api from '../axiosConfig';
import type {
  UserListSummaryDto,
  UserListDetailDto,
  UserListItemDto,
  CreateUserListDto,
  UpdateUserListDto,
  Guid,
} from '@/types/api';

export const userListsService = {
  mine: () => api.get<UserListSummaryDto[]>('/UserLists/mine').then((r) => r.data),
  get: (id: Guid) => api.get<UserListDetailDto>(`/UserLists/${id}`).then((r) => r.data),
  create: (dto: CreateUserListDto) => api.post<UserListSummaryDto>('/UserLists', dto).then((r) => r.data),
  update: (id: Guid, dto: UpdateUserListDto) => api.put(`/UserLists/${id}`, dto).then((r) => r.data),
  remove: (id: Guid) => api.delete(`/UserLists/${id}`).then((r) => r.data),
  addItem: (id: Guid, body: { filmId?: Guid | null; seriesId?: Guid | null }) =>
    api.post<UserListItemDto>(`/UserLists/${id}/items`, body).then((r) => r.data),
  removeItem: (id: Guid, itemId: Guid) => api.delete(`/UserLists/${id}/items/${itemId}`).then((r) => r.data),
  reorder: (id: Guid, itemIds: Guid[]) => api.put(`/UserLists/${id}/items/reorder`, { itemIds }).then((r) => r.data),
};
