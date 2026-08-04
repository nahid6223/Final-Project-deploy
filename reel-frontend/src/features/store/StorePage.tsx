import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import Skeleton from '@/components/ui/Skeleton';
import FilterPill from '@/components/ui/FilterPill';
import EmptyState from '@/components/common/EmptyState';
import { storeService, inventoryService, usersService } from '@/api/services';
import { extractApiError } from '@/api/axiosConfig';
import { useCurrentUserId } from '@/hooks/useCurrentUserId';
import { toast } from '@/store/uiStore';
import { StoreItemType, StoreItemTypeLabel } from '@/types/enums';
import type { GetStoreItemDto, GetUserInventoryDto } from '@/types/api';
import { cn } from '@/utils/cn';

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

function TokenIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <circle cx="12" cy="12" r="9" className="fill-current opacity-20" />
      <circle cx="12" cy="12" r="9" className="fill-none stroke-current" strokeWidth="1.5" />
      <path d="M12 7v10M9.5 9.2c0-1.2 1-1.9 2.5-1.9s2.5.8 2.5 1.9c0 2.6-5 1.6-5 4.4 0 1.2 1 2 2.5 2s2.5-.8 2.5-2" className="fill-none stroke-current" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

/** Emoji icons are stored inline in IconUrl; real images start with http. */
function isImageUrl(icon?: string | null): boolean {
  return !!icon && /^https?:\/\//i.test(icon);
}

function ItemIcon({ item }: { item: GetStoreItemDto }) {
  if (isImageUrl(item.iconUrl)) {
    return (
      <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl ring-1 ring-white/10">
        <img src={item.iconUrl!} alt="" className="h-full w-full object-cover" />
      </div>
    );
  }
  const accent = TYPE_ACCENT[item.type] ?? TYPE_ACCENT[StoreItemType.Accessory];
  return (
    <div className={cn('flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ring-1 ring-white/10', accent)}>
      {item.iconUrl ? (
        <span className="text-2xl leading-none">{item.iconUrl}</span>
      ) : (
        <span className="font-display text-xl font-bold">{item.name.trim().charAt(0).toUpperCase()}</span>
      )}
    </div>
  );
}

interface CardProps {
  item: GetStoreItemDto;
  owned?: GetUserInventoryDto;
  affordable: boolean;
  onBuy: (item: GetStoreItemDto) => void;
  onEquip: (inv: GetUserInventoryDto) => void;
  buying: boolean;
  equipping: boolean;
}

function StoreCard({ item, owned, affordable, onBuy, onEquip, buying, equipping }: CardProps) {
  const isOwned = !!owned;
  const equippable = EQUIPPABLE.has(item.type);

  return (
    <div className="group relative flex flex-col rounded-2xl border border-white/10 bg-noir-100/50 p-4 transition-colors hover:border-white/20">
      {isOwned && (
        <span className="absolute right-3 top-3 rounded-full border border-emerald-400/40 bg-emerald-400/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
          Owned
        </span>
      )}
      <div className="flex items-start gap-3">
        <ItemIcon item={item} />
        <div className="min-w-0 flex-1">
          <h3 className="truncate pr-14 font-semibold text-white">{item.name}</h3>
          {item.description && (
            <p className="mt-1 line-clamp-2 text-sm leading-snug text-white/50">{item.description}</p>
          )}
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-amber-300">
          <TokenIcon className="h-4 w-4" />
          {item.price.toLocaleString()}
        </div>

        {!isOwned ? (
          <button
            type="button"
            onClick={() => onBuy(item)}
            disabled={buying || !affordable}
            title={!affordable ? 'Not enough tokens' : undefined}
            className={cn(
              'rounded-full px-4 py-1.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50',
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
              'rounded-full px-4 py-1.5 text-sm font-semibold transition-colors disabled:opacity-50',
              owned!.isEquipped
                ? 'border border-emerald-400/50 bg-emerald-400/15 text-emerald-200'
                : 'border border-white/20 text-white/85 hover:border-white/40 hover:text-white',
            )}
          >
            {owned!.isEquipped ? 'Equipped' : 'Equip'}
          </button>
        ) : (
          <span className="rounded-full border border-white/10 px-4 py-1.5 text-sm font-medium text-white/45">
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
      toast.success(inv.isEquipped ? 'Unequipped' : `Equipped ${inv.storeItemName}`);
      qc.invalidateQueries({ queryKey: ['inventory', userId] });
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

  // --- Sticky category quick-nav: refs + scroll-spy ---
  const sectionRefs = useRef<Partial<Record<StoreItemType, HTMLElement | null>>>({});
  const visibleRef = useRef<Set<StoreItemType>>(new Set());
  const [activeType, setActiveType] = useState<StoreItemType | null>(null);

  const scrollToType = (type: StoreItemType) => {
    setActiveType(type);
    sectionRefs.current[type]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  useEffect(() => {
    const present = sections.map((s) => s.type);
    if (present.length === 0) return;

    // Keep a valid active section as the visible set changes.
    setActiveType((cur) => (cur != null && present.includes(cur) ? cur : present[0]));

    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const type = Number((e.target as HTMLElement).dataset.type) as StoreItemType;
          if (e.isIntersecting) visibleRef.current.add(type);
          else visibleRef.current.delete(type);
        }
        // The topmost section (in fixed order) currently in the active band wins.
        const top = present.find((t) => visibleRef.current.has(t));
        if (top != null) setActiveType(top);
      },
      // Active band = just under the sticky bars down to ~45% of the viewport.
      { rootMargin: '-150px 0px -55% 0px', threshold: 0 },
    );

    present.forEach((t) => {
      const el = sectionRefs.current[t];
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, [sections]);

  const isLoading = itemsQuery.isLoading || (!!userId && inventoryQuery.isLoading);

  return (
    <div className="mx-auto max-w-6xl px-6 pb-16">
      {/* Header + token balance */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="flex flex-col gap-5 pt-8 sm:flex-row sm:items-end sm:justify-between"
      >
        <div>
          <p className="eyebrow mb-3">Spend your tokens</p>
          <h1 className="font-display text-4xl font-extrabold tracking-tightest text-white sm:text-5xl">Store</h1>
          <p className="mt-3 max-w-md text-white/50">
            Frames, colors, emojis and accessories to make your profile yours.
          </p>
        </div>

        <div className="inline-flex items-center gap-3 self-start rounded-2xl border border-amber-400/30 bg-gradient-to-br from-amber-400/15 to-amber-400/[0.03] px-5 py-3 shadow-glow-sm sm:self-auto">
          <TokenIcon className="h-8 w-8 text-amber-300" />
          <div className="leading-tight">
            <div className="text-xs uppercase tracking-wide text-amber-200/70">Your balance</div>
            <div className="font-display text-2xl font-extrabold text-white">
              {meQuery.isLoading ? '—' : tokens.toLocaleString()}
              <span className="ml-1 text-sm font-semibold text-white/50">tokens</span>
            </div>
          </div>
        </div>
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
            {/* Sticky category quick-nav — smooth-scrolls to each section, highlights the active one */}
            <div className="sticky top-[92px] z-30 -mx-6 mb-8 border-b border-white/[0.06] bg-noir-0/75 px-6 py-3 backdrop-blur-md">
              <div className="no-scrollbar flex gap-2 overflow-x-auto">
                {sections.map((section) => (
                  <div key={section.type} className="shrink-0">
                    <FilterPill active={activeType === section.type} onClick={() => scrollToType(section.type)}>
                      {section.label}
                    </FilterPill>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-12">
              {sections.map((section) => (
                <motion.section
                  key={section.type}
                  data-type={section.type}
                  ref={(el) => {
                    sectionRefs.current[section.type] = el;
                  }}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25 }}
                  className="scroll-mt-[172px]"
                >
                  <div className="mb-4 flex items-baseline gap-3">
                    <h2 className="font-display text-2xl font-bold tracking-tight text-white">{section.label}</h2>
                    <span className="text-sm text-white/35">{section.items.length}</span>
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {section.items.map((item) => {
                      const owned = ownedByItem.get(item.id);
                      return (
                        <StoreCard
                          key={item.id}
                          item={item}
                          owned={owned}
                          affordable={tokens >= item.price}
                          onBuy={(it) => buyMutation.mutate(it)}
                          onEquip={(inv) => equipMutation.mutate(inv)}
                          buying={buyMutation.isPending && buyMutation.variables?.id === item.id}
                          equipping={equipMutation.isPending && equipMutation.variables?.storeItemId === item.id}
                        />
                      );
                    })}
                  </div>
                </motion.section>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
