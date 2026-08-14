import api from '../axiosConfig';
import type { GetStoreItemDto, CreateStoreItemDto, UpdateStoreItemDto, Guid } from '@/types/api';

export const storeService = {
  list: () => api.get<GetStoreItemDto[]>('/StoreItems').then((r) => r.data),
  // Admin: full catalogue including inactive + out-of-window items.
  listAll: () => api.get<GetStoreItemDto[]>('/StoreItems/all').then((r) => r.data),
  get: (id: Guid) => api.get<GetStoreItemDto>(`/StoreItems/${id}`).then((r) => r.data),
  create: (dto: CreateStoreItemDto) => api.post<GetStoreItemDto>('/StoreItems', dto).then((r) => r.data),
  update: (id: Guid, dto: UpdateStoreItemDto) =>
    api.put<GetStoreItemDto>(`/StoreItems/${id}`, dto).then((r) => r.data),
  remove: (id: Guid) => api.delete(`/StoreItems/${id}`).then((r) => r.data),
};
