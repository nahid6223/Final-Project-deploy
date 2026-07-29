import api from '../axiosConfig';
import type { GetNotificationDto, Guid } from '@/types/api';

export const notificationsService = {
  list: () => api.get<GetNotificationDto[]>('/Notifications').then((r) => r.data),
  // backend returns a bare integer count
  unreadCount: () => api.get<number>('/Notifications/unread-count').then((r) => r.data),
  markRead: (id: Guid) => api.put(`/Notifications/${id}/read`).then((r) => r.data),
  markAllRead: () => api.put('/Notifications/read-all').then((r) => r.data),
};
