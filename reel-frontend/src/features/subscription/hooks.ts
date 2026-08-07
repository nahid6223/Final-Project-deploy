import { useMutation, useQuery } from '@tanstack/react-query';
import { subscriptionsService } from '@/api/services';
import { useCurrentUserId } from '@/hooks/useCurrentUserId';
import type { BillingInterval } from '@/types/api';

/** Public plan list with live Stripe prices (for the Pricing page). */
export function usePlans() {
  return useQuery({
    queryKey: ['subscription-plans'],
    queryFn: () => subscriptionsService.plans(),
    staleTime: 5 * 60_000,
  });
}

/** The signed-in user's subscription status (tier + expiry). */
export function useSubscription() {
  const userId = useCurrentUserId();
  return useQuery({
    queryKey: ['subscription', userId],
    queryFn: () => subscriptionsService.me(),
    enabled: !!userId,
    staleTime: 60_000,
  });
}

/** Start Stripe Checkout for a paid tier + billing interval and redirect the browser to it. */
export function useStartCheckout() {
  return useMutation({
    mutationFn: ({ tier, interval }: { tier: 'Pro' | 'ProPlus'; interval: BillingInterval }) =>
      subscriptionsService.createCheckoutSession(tier, interval),
    onSuccess: (res) => { window.location.href = res.url; },
  });
}

/** Open the Stripe Billing Portal and redirect the browser to it. */
export function useOpenPortal() {
  return useMutation({
    mutationFn: () => subscriptionsService.createPortalSession(),
    onSuccess: (res) => { window.location.href = res.url; },
  });
}
