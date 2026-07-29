import api from '../axiosConfig';
import type {
  GetProfileDto,
  UpdateProfileDto,
  NotificationPreferences,
  UpdateNotificationPreferencesDto,
} from '@/types/api';

export const usersService = {
  getMe: () => api.get<GetProfileDto>('/Users/me').then((r) => r.data),
  updateMe: (dto: UpdateProfileDto) => api.put<GetProfileDto>('/Users/me', dto).then((r) => r.data),
  getNotificationPreferences: () =>
    api.get<NotificationPreferences>('/Users/me/notification-preferences').then((r) => r.data),
  updateNotificationPreferences: (dto: UpdateNotificationPreferencesDto) =>
    api.put<NotificationPreferences>('/Users/me/notification-preferences', dto).then((r) => r.data),
};
