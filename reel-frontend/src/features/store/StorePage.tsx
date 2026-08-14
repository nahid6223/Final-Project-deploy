import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import Skeleton from '@/components/ui/Skeleton';
import FilterPill from '@/components/ui/FilterPill';
import TokenIcon from '@/components/ui/TokenIcon';
import EmptyState from '@/components/common/EmptyState';
import { storeService, inventoryService, usersService } from '@/api/services';
import { extractApiError } from '@/api/axiosConfig';
import { useCurrentUserId } from '@/hooks/useCurrentUserId';
import { useSubscription } from '@/features/subscription/hooks';
import { toast } from '@/store/uiStore';
import { StoreItemType, StoreItemTypeLabel, Rarity, RarityLabel } from '@/types/enums';
import type { GetStoreItemDto, GetUserInventoryDto, GetProfileDto, PublicProfileDto } from '@/types/api';
import { cn } from '@/utils/cn';
import { posterUrl } from '@/utils/tmdb';
import { usernameColorProps } from '@/features/profile/textColorStyles';
import FramedAvatar from '@/components/common/FramedAvatar';
import { accessoryIcon } from './accessoryIcons';

/** Apply an integer percent discount to a token price (matches the server's rounding). */
function discountedPrice(price: number, percent: number): number {
  if (percent <= 0) return price;
  return Math.max(0, Math.round((price * (100 - percent)) / 100));
}

/** Types the user can equip/unequip (StreakFreeze is a consumable, not wearable). */
const EQUIPPABLE = new Set<StoreItemType>([
  StoreItemType.ProfileFrame,
  StoreItemType.TextColor,
  StoreItemType.Emoji,
  StoreItemType.Accessory,
]);

/** Order the category sections are shown in. */
const SECTION_ORDER: StoreItemType[] = [
  StoreItemType.ProfileFrame,
  StoreItemType.TextColor,
  StoreItemType.Emoji,
  StoreItemType.Accessory,
  StoreItemType.StreakFreeze,
];

/** Per-type accent used for the placeholder icon tile. */
const TYPE_ACCENT: Record<StoreItemType, string> = {
  [StoreItemType.ProfileFrame]: 'from-reel-red/30 to-reel-red/5 text-reel-red',
  [StoreItemType.TextColor]: 'from-fuchsia-500/25 to-fuchsia-500/5 text-fuchsia-300',
  [StoreItemType.Emoji]: 'from-amber-400/25 to-amber-400/5 text-amber-300',
  [StoreItemType.Accessory]: 'from-cyan-400/25 to-cyan-400/5 text-cyan-300',
  [StoreItemType.StreakFreeze]: 'from-sky-400/25 to-sky-400/5 text-sky-300',
};

/** Emoji icons are stored inline in IconUrl; real images start with http. */
function isImageUrl(icon?: string | null): boolean {
  return !!icon && /^https?:\/\//i.test(icon);
}

const UserGlyph = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" className="text-white/70" aria-hidden>
    <path d="M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10zm0 2c-4.42 0-8 2.69-8 6v2h16v-2c0-3.31-3.58-6-8-6z" />
  </svg>
);

/** ProfileFrame preview: the same CSS frame ring used on profiles (frameStyles.ts), wrapped around a
 *  small avatar (the signed-in user's photo when available, else a placeholder) — so it matches what
 *  the user sees once equipped. The ring/glow is box-shadow, so the circle's overflow-hidden (which
 *  clips the photo to a circle) doesn't clip it. */
function FramePreview({ name, avatarSrc, avatarName }: { name: string; avatarSrc?: string | null; avatarName?: string | null }) {
  const url = posterUrl(avatarSrc);
  const initial = (avatarName?.trim().charAt(0) || '').toUpperCase();
  return (
    <div className="flex h-20 w-20 shrink-0 items-center justify-center">
      <FramedAvatar frameName={name} sizeClass="h-14 w-14">
        <div className="absolute inset-0 flex items-center justify-center text-sm font-bold text-white/90">
          {initial || <UserGlyph />}
        </div>
        {url && (
          <img src={url} alt="" className="relative h-full w-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
        )}
      </FramedAvatar>
    </div>
  );
}

/** TextColor preview: an "Aa" sample rendered with the item's actual colour/effect (textColorStyles.ts). */
function ColorPreview({ name }: { name: string }) {
  const fx = usernameColorProps(name);
  return (
    <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl bg-noir-300 ring-1 ring-white/10">
      <span className={cn('font-display text-3xl font-extrabold leading-none', fx.className)} style={fx.style}>
        Aa
      </span>
    </div>
  );
}

function ItemIcon({ item, avatarSrc, avatarName }: { item: GetStoreItemDto; avatarSrc?: string | null; avatarName?: string | null }) {
  // A real uploaded image asset (admin-set) always wins.
  if (isImageUrl(item.iconUrl)) {
    return (
      <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl ring-1 ring-white/10">
        <img src={item.iconUrl!} alt="" className="h-full w-full object-cover" />
      </div>
    );
  }
  // Frames & colors have no icon glyph — preview the actual cosmetic instead of a letter box.
  if (item.type === StoreItemType.ProfileFrame) return <FramePreview name={item.name} avatarSrc={avatarSrc} avatarName={avatarName} />;
  if (item.type === StoreItemType.TextColor) return <ColorPreview name={item.name} />;

  // Accessories with bespoke Red-Noir SVG art (keyed by name). Others fall through to the glyph.
  const accessorySvg = item.type === StoreItemType.Accessory ? accessoryIcon(item.name) : undefined;
  if (accessorySvg) {
    return (
      <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl bg-noir-300 ring-1 ring-white/10">
        <img src={accessorySvg} alt="" className="h-11 w-11" />
      </div>
    );
  }

  // Emoji / StreakFreeze (and any unmapped item) carry their glyph inline in iconUrl.
  const accent = TYPE_ACCENT[item.type] ?? TYPE_ACCENT[StoreItemType.Accessory];
  return (
    <div className={cn('flex h-20 w-20 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ring-1 ring-white/10', accent)}>
      {item.iconUrl ? (
        <span className="text-4xl leading-none">{item.iconUrl}</span>
      ) : (
        <span className="font-display text-2xl font-bold">{item.name.trim().charAt(0).toUpperCase()}</span>
      )}
    </div>
  );
}

/** Push an equip/unequip straight into the cached profiles so equipped cosmetics change without a
 *  refetch (same setQueryData pattern as the quest-claim fix). `nowEquipped` is the post-toggle state. */
function applyEquipToProfile(qc: QueryClient, userId: string | null | undefined, item: GetStoreItemDto, nowEquipped: boolean) {
  let patch: Partial<Pick<GetProfileDto, 'equippedFrameName' | 'equippedTextColorName' | 'equippedEmoji' | 'equippedAccessoryName'>>;
  switch (item.type) {
    case StoreItemType.ProfileFrame: patch = { equippedFrameName: nowEquipped ? item.name : null }; break;
    case StoreItemType.TextColor: patch = { equippedTextColorName: nowEquipped ? item.name : null }; break;
    case StoreItemType.Emoji: patch = { equippedEmoji: nowEquipped ? (item.iconUrl ?? null) : null }; break;
    case StoreItemType.Accessory: patch = { equippedAccessoryName: nowEquipped ? item.name : null }; break;
    default: return;
  }
  qc.setQueryData<GetProfileDto>(['me'], (old) => (old ? { ...old, ...patch } : old));
  if (userId) qc.setQueryData<PublicProfileDto>(['profile', userId], (old) => (old ? { ...old, ...patch } : old));
}

/** Day-based countdown for a time-limited item, e.g. "Ends in 3 days" / "Ends today".
 *  Returns null when there's no end date or it's already past (such items are filtered out server-side). */
function endsInLabel(until?: string | null): string | null {
  if (!until) return null;
  const ms = new Date(until).getTime() - Date.now();
  if (Number.isNaN(ms) || ms <= 0) return null;
  const DAY = 86_400_000;
  if (ms < DAY) return 'Ends today';
  const days = Math.round(ms / DAY);
  return `Ends in ${days} day${days === 1 ? '' : 's'}`;
}

/** Pill classes per stored rarity tier (StoreItem.Rarity, admin-set). */
const RARITY_CLS: Record<Rarity, string> = {
  [Rarity.Common]: 'border-white/15 bg-white/5 text-white/55',
  [Rarity.Rare]: 'border-sky-400/40 bg-sky-400/10 text-sky-200',
  [Rarity.Epic]: 'border-fuchsia-400/40 bg-fuchsia-400/10 text-fuchsia-200',
  [Rarity.Legendary]: 'border-amber-300/40 bg-amber-300/10 text-amber-200',
};

/** The rarity pill for a card: the item's stored rarity tier, except subscription-exclusive items
 *  which get their own "Exclusive" pill (they're granted by tier, not part of the rarity ladder). */
function rarityBadge(item: GetStoreItemDto): { label: string; cls: string } {
  if (item.isSubscriptionExclusive)
    return { label: 'Exclusive', cls: 'border-violet-300/40 bg-violet-300/10 text-violet-200' };
  return { label: RarityLabel[item.rarity], cls: RARITY_CLS[item.rarity] };
}

interface CardProps {
  item: GetStoreItemDto;
  owned?: GetUserInventoryDto;
  affordable: boolean;
  /** Pro Plus store discount percent (0 for everyone else). */
  discountPercent: number;
  onBuy: (item: GetStoreItemDto) => void;
  onEquip: (inv: GetUserInventoryDto) => void;
  buying: boolean;
  equipping: boolean;
  /** Signed-in user's avatar — shown inside ProfileFrame previews so they match once equipped. */
  avatarSrc?: string | null;
  avatarName?: string | null;
}

function StoreCard({ item, owned, affordable, discountPercent, onBuy, onEquip, buying, equipping, avatarSrc, avatarName }: CardProps) {
  const isOwned = !!owned;
  const equippable = EQUIPPABLE.has(item.type);
  const isExclusive = item.isSubscriptionExclusive;
  // Discount applies only to real (token) purchases, never the subscription-exclusive frame.
  const hasDiscount = !isExclusive && discountPercent > 0 && item.price > 0;
  const finalPrice = hasDiscount ? discountedPrice(item.price, discountPercent) : item.price;
  const rarity = rarityBadge(item);
  const endsIn = endsInLabel(item.availableUntil);

  return (
    <div className="group relative flex h-full min-h-[17rem] flex-col items-center rounded-2xl border border-white/10 bg-noir-100/50 p-5 text-center transition-colors hover:border-white/20">
      {/* Seasonal countdown — top-left, so it never collides with the Owned/Pro Plus badge (top-right). */}
      {endsIn && (
        <span className="absolute left-3 top-3 rounded-full bg-reel-red px-2 py-0.5 text-[11px] font-semibold text-white shadow-glow-sm">
          {endsIn}
        </span>
      )}

      {isOwned ? (
        <span className="absolute right-3 top-3 rounded-full border border-emerald-400/40 bg-emerald-400/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
          Owned
        </span>
      ) : isExclusive ? (
        <span className="absolute right-3 top-3 rounded-full border border-violet-300/40 bg-violet-300/10 px-2 py-0.5 text-[11px] font-semibold text-violet-200">
          Pro Plus
        </span>
      ) : null}

      {/* 1. Preview — centered near the top */}
      <div className="mt-2 flex justify-center">
        <ItemIcon item={item} avatarSrc={avatarSrc} avatarName={avatarName} />
      </div>

      {/* 2. Name */}
      <h3 className="mt-4 line-clamp-2 px-1 font-semibold text-white">{item.name}</h3>

      {/* 3. Type + Rarity pills */}
      <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
        <span className="rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white/60">
          {StoreItemTypeLabel[item.type]}
        </span>
        <span className={cn('rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide', rarity.cls)}>
          {rarity.label}
        </span>
      </div>

      {/* 4. Price + action, anchored to the bottom */}
      <div className="mt-auto flex w-full flex-col items-center gap-2.5 pt-5">
        {isExclusive ? (
          // Granted with a Pro Plus subscription — not a token price.
          <div className="text-sm font-semibold text-violet-200">Subscription perk</div>
        ) : (
          <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-amber-300">
            <TokenIcon className="h-4 w-4" />
            {hasDiscount && (
              <span className="text-white/40 line-through">{item.price.toLocaleString()}</span>
            )}
            <span>{finalPrice.toLocaleString()}</span>
            {hasDiscount && (
              <span className="rounded-full bg-violet-300/15 px-1.5 py-0.5 text-[10px] font-bold text-violet-200">
                -{discountPercent}%
              </span>
            )}
          </div>
        )}

        {isExclusive && !isOwned ? (
          <span className="w-full rounded-full border border-violet-300/30 px-4 py-2 text-sm font-medium text-violet-200/80">
            Pro Plus only
          </span>
        ) : !isOwned ? (
          <button
            type="button"
            onClick={() => onBuy(item)}
            disabled={buying || !affordable}
            title={!affordable ? 'Not enough tokens' : undefined}
            className={cn(
              'w-full rounded-full px-4 py-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50',
              affordable
                ? 'bg-reel-red text-white shadow-glow-sm hover:bg-reel-red-soft'
                : 'border border-white/15 bg-white/5 text-white/60',
            )}
          >
            {buying ? 'Buying…' : affordable ? 'Buy' : 'Locked'}
          </button>
        ) : equippable ? (
          <button
            type="button"
            onClick={() => onEquip(owned!)}
            disabled={equipping}
            className={cn(
              'group/eq w-full rounded-full px-4 py-2 text-sm font-semibold transition-colors disabled:opacity-50',
              owned!.isEquipped
                ? 'border border-emerald-400/50 bg-emerald-400/15 text-emerald-200 hover:border-reel-red/50 hover:bg-reel-red/15 hover:text-reel-red-soft'
                : 'border border-white/20 text-white/85 hover:border-white/40 hover:text-white',
            )}
          >
            {owned!.isEquipped ? (
              <>
                <span className="group-hover/eq:hidden">Equipped</span>
                <span className="hidden group-hover/eq:inline">Unequip</span>
              </>
            ) : (
              'Equip'
            )}
          </button>
        ) : (
          <span className="w-full rounded-full border border-white/10 px-4 py-2 text-sm font-medium text-white/45">
            In inventory
          </span>
        )}
      </div>
    </div>
  );
}

export default function StorePage() {
  const userId = useCurrentUserId();
  const qc = useQueryClient();

  const meQuery = useQuery({ queryKey: ['me'], queryFn: () => usersService.getMe() });
  const { data: sub } = useSubscription();
  const discountPercent = sub?.storeDiscountPercent ?? 0;
  const itemsQuery = useQuery({ queryKey: ['store-items'], queryFn: () => storeService.list() });
  const inventoryQuery = useQuery({
    queryKey: ['inventory', userId],
    queryFn: () => inventoryService.byUser(userId!),
    enabled: !!userId,
  });

  const tokens = meQuery.data?.tokens ?? 0;

  // storeItemId -> owned inventory entry (first one, for equip target).
  const ownedByItem = useMemo(() => {
    const map = new Map<string, GetUserInventoryDto>();
    for (const inv of inventoryQuery.data ?? []) {
      if (!map.has(inv.storeItemId)) map.set(inv.storeItemId, inv);
    }
    return map;
  }, [inventoryQuery.data]);

  const buyMutation = useMutation({
    mutationFn: (item: GetStoreItemDto) => inventoryService.purchase({ storeItemId: item.id }),
    onSuccess: (_data, item) => {
      toast.success(`Purchased ${item.name}`);
      qc.invalidateQueries({ queryKey: ['me'] });
      qc.invalidateQueries({ queryKey: ['inventory', userId] });
    },
    onError: (e) => toast.error(extractApiError(e).message ?? 'Purchase failed.'),
  });

  const equipMutation = useMutation({
    mutationFn: (inv: GetUserInventoryDto) => inventoryService.equip({ userInventoryId: inv.id }),
    onSuccess: (_data, inv) => {
      const nowEquipped = !inv.isEquipped; // EquipAsync toggles
      toast.success(nowEquipped ? `Equipped ${inv.storeItemName}` : 'Unequipped');
      qc.invalidateQueries({ queryKey: ['inventory', userId] });
      const item = (itemsQuery.data ?? []).find((i) => i.id === inv.storeItemId);
      if (item) applyEquipToProfile(qc, userId, item, nowEquipped);
    },
    onError: (e) => toast.error(extractApiError(e).message ?? 'Could not equip item.'),
  });

  // Group available items by category, in the fixed section order.
  const sections = useMemo(() => {
    const items = itemsQuery.data ?? [];
    return SECTION_ORDER.map((type) => ({
      type,
      label: StoreItemTypeLabel[type],
      items: items.filter((i) => i.type === type),
    })).filter((s) => s.items.length > 0);
  }, [itemsQuery.data]);

  // Category filter — the selected tab renders ONLY its own section (a true tab switch).
  const [activeType, setActiveType] = useState<StoreItemType | null>(null);

  // Default to the first available category, and keep the selection valid as items load.
  useEffect(() => {
    const present = sections.map((s) => s.type);
    setActiveType((cur) => (cur != null && present.includes(cur) ? cur : present[0] ?? null));
  }, [sections]);

  const activeSection = sections.find((s) => s.type === activeType) ?? null;

  const isLoading = itemsQuery.isLoading || (!!userId && inventoryQuery.isLoading);

  return (
    <div className="mx-auto max-w-6xl px-6 pb-16">
      {/* Header — token balance now lives sitewide in the navbar (see TokenBadge). */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="pt-8"
      >
        <p className="eyebrow mb-3">Spend your tokens</p>
        <h1 className="font-display text-4xl font-extrabold tracking-tightest text-white sm:text-5xl">Store</h1>
        <p className="mt-3 max-w-md text-white/50">
          Frames, colors, emojis and accessories to make your profile yours.
        </p>
        {discountPercent > 0 && (
          <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-violet-300/40 bg-violet-300/10 px-4 py-1.5 text-sm font-semibold text-violet-200">
            <span className="text-base leading-none">✦</span>
            Pro Plus perk: {discountPercent}% off every purchase — applied automatically at checkout.
          </div>
        )}
      </motion.div>

      {/* Body */}
      <div className="mt-10">
        {isLoading ? (
          <div className="space-y-10">
            {Array.from({ length: 2 }).map((_, s) => (
              <div key={s}>
                <Skeleton className="mb-4 h-6 w-40" />
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <Skeleton key={i} className="h-36 rounded-2xl" />
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : itemsQuery.isError ? (
          <EmptyState title="Couldn't load the store" description="Please try again in a moment." />
        ) : sections.length === 0 ? (
          <EmptyState title="The store is empty" description="Check back soon — new items are on the way." />
        ) : (
          <>
            {/* Category tabs — selecting one renders ONLY that category (a true filter, not an anchor). */}
            <div className="sticky top-[92px] z-30 -mx-6 mb-8 border-b border-white/[0.06] bg-noir-0/75 px-6 py-3 backdrop-blur-md">
              <div className="no-scrollbar flex gap-2 overflow-x-auto">
                {sections.map((section) => (
                  <div key={section.type} className="shrink-0">
                    <FilterPill active={activeType === section.type} onClick={() => setActiveType(section.type)}>
                      {section.label}
                    </FilterPill>
                  </div>
                ))}
              </div>
            </div>

            {activeSection && (
              <motion.section
                key={activeSection.type}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25 }}
              >
                <div className="mb-4 flex items-baseline gap-3">
                  <h2 className="font-display text-2xl font-bold tracking-tight text-white">{activeSection.label}</h2>
                  <span className="text-sm text-white/35">{activeSection.items.length}</span>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {activeSection.items.map((item) => {
                    const owned = ownedByItem.get(item.id);
                    const effPrice = item.isSubscriptionExclusive ? item.price : discountedPrice(item.price, discountPercent);
                    return (
                      <StoreCard
                        key={item.id}
                        item={item}
                        owned={owned}
                        affordable={tokens >= effPrice}
                        discountPercent={discountPercent}
                        onBuy={(it) => buyMutation.mutate(it)}
                        onEquip={(inv) => equipMutation.mutate(inv)}
                        buying={buyMutation.isPending && buyMutation.variables?.id === item.id}
                        equipping={equipMutation.isPending && equipMutation.variables?.storeItemId === item.id}
                        avatarSrc={meQuery.data?.profilePictureUrl}
                        avatarName={meQuery.data?.username}
                      />
                    );
                  })}
                </div>
              </motion.section>
            )}
          </>
        )}
      </div>
    </div>
  );
}
