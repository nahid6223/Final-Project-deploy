import api from '../axiosConfig';
import type { GetCategoryDto, CreateCategoryDto, UpdateCategoryDto, Guid } from '@/types/api';

export const categoriesService = {
  list: () => api.get<GetCategoryDto[]>('/Categories').then((r) => r.data),
  get: (id: Guid) => api.get<GetCategoryDto>(`/Categories/${id}`).then((r) => r.data),
  create: (dto: CreateCategoryDto) => api.post<GetCategoryDto>('/Categories', dto).then((r) => r.data),
  update: (id: Guid, dto: UpdateCategoryDto) => api.put<GetCategoryDto>(`/Categories/${id}`, dto).then((r) => r.data),
  remove: (id: Guid) => api.delete(`/Categories/${id}`).then((r) => r.data),
};
