import api from '../axiosConfig';
import type { UpcomingContentDto } from '@/types/api';

export const homeService = {
  // "Coming Soon": merged, date-sorted upcoming Films + Series (top 10).
  upcoming: () => api.get<UpcomingContentDto[]>('/Home/upcoming').then((r) => r.data),
};
