import api from '../axiosConfig';
import type { SearchResultDto } from '@/types/api';

export const searchService = {
  search: (query: string) =>
    api.get<SearchResultDto>('/Search', { params: { query } }).then((r) => r.data),
};
