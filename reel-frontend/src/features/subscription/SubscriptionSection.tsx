import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShinyButton } from '@/components/ui';
import TierBadge from '@/components/common/TierBadge';
import { toast } from '@/store/uiStore';
import { extractApiError } from '@/api/axiosConfig';
import { paths } from '@/routes/paths';
import { SubscriptionTier } from '@/types/enums';
import { useSubscription, useOpenPortal } from './hooks';

const TIER_NAME: Record<SubscriptionTier, string> = {
  [SubscriptionTier.Standard]: 'Standard',
  [SubscriptionTier.Pro]: 'Pro',
  [SubscriptionTier.ProPlus]: 'Pro Plus',
};

/** Current-plan summary + manage/upgrade action, for the Settings page. */
export default function SubscriptionSection() {
  const navigate = useNavigate();
  const { data, isLoading } = useSubscription();
  const portal = useOpenPortal();
  const toasted = useRef(false);

  // Toast once after returning from a successful Stripe Checkout.
  useEffect(() => {
    if (toasted.current) return;
    if (new URLSearchParams(window.location.search).get('subscription') === 'success') {
      toasted.current = true;
      toast.success('Subscription active — thanks for supporting REEL!');
    }
  }, []);

  if (isLoading || !data) {
    return <div className="h-12 animate-pulse rounded-xl bg-white/5" />;
  }

  const isPaid = data.tier !== SubscriptionTier.Standard;

  // Guard against a missing/epoch/invalid date (e.g. a Unix-0 → 1970 value): only show a real
  // renewal date, otherwise fall back to a plain "Active subscription".
  const renewsOn = (() => {
    if (!data.expiresAt) return null;
    const d = new Date(data.expiresAt);
    return Number.isNaN(d.getTime()) || d.getUTCFullYear() < 2001 ? null : d;
  })();

  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-white">{TIER_NAME[data.tier]}</span>
          <TierBadge tier={data.tier} />
        </div>
        <p className="mt-1 text-xs text-white/45">
          {isPaid
            ? renewsOn
              ? `Renews ${renewsOn.toLocaleDateString()}`
              : 'Active subscription'
            : 'Free plan · up to 2 groups and 5 lists'}
        </p>
      </div>

      {isPaid ? (
        <ShinyButton
          size="sm"
          variant="outline"
          onClick={() => portal.mutate(undefined, { onError: (e) => toast.error(extractApiError(e).message ?? 'Could not open billing portal.') })}
          disabled={portal.isPending}
        >
          {portal.isPending ? 'Opening…' : 'Manage subscription'}
        </ShinyButton>
      ) : (
        <ShinyButton size="sm" onClick={() => navigate(paths.pricing)}>
          Upgrade to Pro
        </ShinyButton>
      )}
    </div>
  );
}
