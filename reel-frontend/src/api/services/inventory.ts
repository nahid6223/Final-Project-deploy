import api from '../axiosConfig';
import type { GetUserInventoryDto, PurchaseItemDto, EquipItemDto, Guid } from '@/types/api';

export const inventoryService = {
  byUser: (userId: Guid) => api.get<GetUserInventoryDto[]>(`/UserInventories/user/${userId}`).then((r) => r.data),
  // IDOR-safe: no userId in body — derived from the JWT
  purchase: (dto: PurchaseItemDto) => api.post('/UserInventories/purchase', dto).then((r) => r.data),
  equip: (dto: EquipItemDto) => api.post('/UserInventories/equip', dto).then((r) => r.data),
};
