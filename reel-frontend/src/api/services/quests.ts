import api from '../axiosConfig';
import type { QuestsOverviewDto } from '@/types/api';

export const questsService = {
  /** The signed-in user's quest board (one-time / tiered / weekly). */
  me: () => api.get<QuestsOverviewDto>('/Quests/me').then((r) => r.data),
};
