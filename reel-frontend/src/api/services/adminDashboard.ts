import api from '../axiosConfig';
import type {
  DashboardStatsDto,
  UserGrowthPointDto,
  SubscriptionDistributionDto,
  GenrePopularityItemDto,
  RecentUserDto,
  RecentContentDto,
  RecentSubscriptionDto,
  MrrDto,
} from '@/types/api';

const BASE = '/admin/dashboard';

export const adminDashboardService = {
  stats: () => api.get<DashboardStatsDto>(`${BASE}/stats`).then((r) => r.data),
  userGrowth: (days = 30) =>
    api.get<UserGrowthPointDto[]>(`${BASE}/user-growth`, { params: { days } }).then((r) => r.data),
  subscriptionDistribution: () =>
    api.get<SubscriptionDistributionDto>(`${BASE}/subscription-distribution`).then((r) => r.data),
  genrePopularity: (take = 8) =>
    api.get<GenrePopularityItemDto[]>(`${BASE}/genre-popularity`, { params: { take } }).then((r) => r.data),
  recentUsers: (take = 8) =>
    api.get<RecentUserDto[]>(`${BASE}/recent-users`, { params: { take } }).then((r) => r.data),
  recentContent: (take = 8) =>
    api.get<RecentContentDto[]>(`${BASE}/recent-content`, { params: { take } }).then((r) => r.data),
  recentSubscriptions: (take = 8) =>
    api.get<RecentSubscriptionDto[]>(`${BASE}/recent-subscriptions`, { params: { take } }).then((r) => r.data),
  mrr: (days = 30) => api.get<MrrDto>(`${BASE}/mrr`, { params: { days } }).then((r) => r.data),
};
