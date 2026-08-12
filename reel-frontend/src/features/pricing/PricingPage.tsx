import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { PricingCard } from '@/components/ui';
import type { PricingTier } from '@/components/ui/PricingCard';
import { useAuth } from '@/hooks/useAuth';
import { toast } from '@/store/uiStore';
import { extractApiError } from '@/api/axiosConfig';
import { cn } from '@/utils/cn';
import { paths } from '@/routes/paths';
import { SubscriptionTier } from '@/types/enums';
import type { SubscriptionPlanDto } from '@/types/api';
import { usePlans, useSubscription, useStartCheckout, useOpenPortal } from '@/features/subscription/hooks';

/** Static plan copy — real feature sets actually implemented in the app. Prices come
 *  live from Stripe (see below), with these as the fallback when the API is unreachable. */
const PLANS: {
  name: string;
  tier: SubscriptionTier;
  tagline: string;
  featured?: boolean;
  /** Fallback display prices used only when the live Stripe plans aren't loaded. */
  fallbackMonthly: string;
  fallbackAnnualPerMonth?: string;
  fallbackAnnualPerYear?: string;
  perks: string[];
}[] = [
  {
    name: 'Standard',
    tier: SubscriptionTier.Standard,
    tagline: 'The free tier',
    fallbackMonthly: '$0',
    perks: [
      'Streaming, watchlist & reviews',
      'Duels, tournaments & the country map',
      'Up to 2 groups',
      'Up to 5 custom lists',
    ],
  },
  {
    name: 'Pro',
    tier: SubscriptionTier.Pro,
    tagline: 'For cinephiles',
    featured: true,
    fallbackMonthly: '$4.99',
    fallbackAnnualPerMonth: '$3.99',
    fallbackAnnualPerYear: '$47.88',
    perks: [
      'Everything in Standard',
      'Unlimited groups',
      'Unlimited custom lists',
      'Gold “PRO” badge on your profile',
    ],
  },
  {
    name: 'Pro Plus',
    tier: SubscriptionTier.ProPlus,
    tagline: 'The full reel',
    fallbackMonthly: '$9.99',
    fallbackAnnualPerMonth: '$7.99',
    fallbackAnnualPerYear: '$95.88',
    perks: [
      'Everything in Pro',
      'Distinct gold “PRO PLUS” badge',
      '15% off all Store purchases',
      'Unlimited AI assistant',
      'Exclusive Platinum Aura profile frame',
    ],
  },
];

/** Format a Stripe minor-unit amount (e.g. cents) as a display price. */
function fmtAmount(amount: number, currency = 'usd'): string {
  const symbol = currency.toLowerCase() === 'usd' ? '$' : `${currency.toUpperCase()} `;
  return `${symbol}${(amount / 100).toFixed(2)}`;
}

export default function PricingPage() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const { data: plans } = usePlans();
  const { data: sub } = useSubscription();
  const checkout = useStartCheckout();
  const portal = useOpenPortal();

  const [annual, setAnnual] = useState(false);

  const currentTier = sub?.tier ?? SubscriptionTier.Standard;
  const busy = checkout.isPending || portal.isPending;

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('subscription') === 'cancelled')
      toast.info('Checkout cancelled — no changes made.');
  }, []);

  const planFor = (tier: SubscriptionTier): SubscriptionPlanDto | undefined =>
    plans?.find((p) => p.tier === tier && p.interval === (annual ? 'year' : 'month'));

  /** Interval-aware price + note for a plan card. Standard is always $0/forever. */
  const priceInfo = (def: (typeof PLANS)[number]): Pick<PricingTier, 'price' | 'period' | 'priceNote'> => {
    if (def.tier === SubscriptionTier.Standard) return { price: '$0', period: '/forever' };

    const live = planFor(def.tier);
    if (!annual) {
      return { price: live ? fmtAmount(live.unitAmount, live.currency) : def.fallbackMonthly, period: '/mo' };
    }
    // Annual: show the monthly-equivalent big, with the yearly total as a note.
    const perMonth = live ? fmtAmount(live.unitAmount / 12, live.currency) : def.fallbackAnnualPerMonth!;
    const perYear = live ? fmtAmount(live.unitAmount, live.currency) : def.fallbackAnnualPerYear!;
    return { price: perMonth, period: '/mo', priceNote: `billed annually (${perYear}/yr)` };
  };

  const ctaFor = (tier: SubscriptionTier): string => {
    if (tier === SubscriptionTier.Standard) return currentTier === SubscriptionTier.Standard ? 'Current plan' : 'Free plan';
    // Paid tier: a subscriber manages/switches via the portal; a free user picks a plan.
    if (currentTier !== SubscriptionTier.Standard) return tier === currentTier ? 'Manage plan' : 'Switch plan';
    return `Choose ${tier === SubscriptionTier.Pro ? 'Pro' : 'Pro Plus'}`;
  };

  const onChoose = (tier: SubscriptionTier) => {
    if (busy) return;
    if (tier === SubscriptionTier.Standard) return;
    if (!isAuthenticated) { navigate(paths.login); return; }
    // Already on a paid plan → manage via the billing portal (upgrade/downgrade/cancel happen
    // there). Never start a second checkout, which would create a parallel subscription.
    if (currentTier !== SubscriptionTier.Standard) {
      portal.mutate(undefined, { onError: (e) => toast.error(extractApiError(e).message ?? 'Could not open billing portal.') });
      return;
    }
    checkout.mutate(
      { tier: tier === SubscriptionTier.ProPlus ? 'ProPlus' : 'Pro', interval: annual ? 'annual' : 'monthly' },
      { onError: (e) => toast.error(extractApiError(e).message ?? 'Could not start checkout.') },
    );
  };

  return (
    <div className="mx-auto max-w-6xl px-6 pb-20">
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} className="pt-10 text-center">
        <p className="eyebrow mb-3">Plans</p>
        <h1 className="font-display text-4xl font-extrabold tracking-tightest text-white sm:text-5xl">Choose your plan</h1>
        <p className="mx-auto mt-3 max-w-md text-white/50">Go Pro for unlimited groups &amp; custom lists and a gold badge on your profile. Cancel anytime.</p>
      </motion.div>

      {/* Monthly / Annual billing toggle */}
      <div className="mt-8 flex items-center justify-center gap-3">
        <div className="inline-flex rounded-full border border-white/10 bg-noir-100/60 p-1">
          {([['Monthly', false], ['Annual', true]] as const).map(([label, isAnnual]) => (
            <button
              key={label}
              onClick={() => setAnnual(isAnnual)}
              className={cn(
                'relative rounded-full px-5 py-2 text-sm font-medium transition-colors',
                annual === isAnnual ? 'text-white' : 'text-white/55 hover:text-white/85',
              )}
            >
              {annual === isAnnual && (
                <motion.span
                  layoutId="billing-interval-pill"
                  className="absolute inset-0 rounded-full bg-reel-red/15 ring-1 ring-reel-red/50 shadow-glow-sm"
                  transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                />
              )}
              <span className="relative z-10">{label}</span>
            </button>
          ))}
        </div>
        {annual && (
          <motion.span
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="rounded-full border border-reel-red/50 bg-reel-red/10 px-3 py-1 text-xs font-semibold text-reel-red-soft"
          >
            Save 20%
          </motion.span>
        )}
      </div>

      {/* items-stretch → every card fills the row's height, so differing perk counts never make
          one card taller than the others (the perk list flexes to absorb the difference). */}
      <div className="mt-10 grid grid-cols-1 items-stretch gap-6 lg:grid-cols-3">
        {PLANS.map((p) => {
          const { price, period, priceNote } = priceInfo(p);
          const card: PricingTier = {
            name: p.name,
            price,
            period,
            priceNote,
            tagline: p.tagline,
            perks: p.perks,
            featured: p.featured,
            cta: ctaFor(p.tier),
          };
          return <PricingCard key={p.name} tier={card} onChoose={() => onChoose(p.tier)} />;
        })}
      </div>

      {busy && <p className="mt-6 text-center text-sm text-white/50">Redirecting to secure checkout…</p>}
    </div>
  );
}
