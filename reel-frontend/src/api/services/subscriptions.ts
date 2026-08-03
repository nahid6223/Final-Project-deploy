import api from '../axiosConfig';
import type { SubscriptionStatusDto, CheckoutUrlDto, SubscriptionPlanDto } from '@/types/api';

export const subscriptionsService = {
  plans: () => api.get<SubscriptionPlanDto[]>('/Subscriptions/plans').then((r) => r.data),
  me: () => api.get<SubscriptionStatusDto>('/Subscriptions/me').then((r) => r.data),
  createCheckoutSession: (tier: 'Pro' | 'ProPlus') =>
    api.post<CheckoutUrlDto>('/Subscriptions/create-checkout-session', { tier }).then((r) => r.data),
  createPortalSession: () =>
    api.post<CheckoutUrlDto>('/Subscriptions/create-portal-session').then((r) => r.data),
};
