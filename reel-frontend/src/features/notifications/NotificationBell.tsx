import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { notificationsService } from '@/api/services';
import { startNotificationsHub, stopNotificationsHub } from '@/api/notificationsHub';
import { toast } from '@/store/uiStore';
import { paths } from '@/routes/paths';
import { timeAgo } from '@/utils/time';
import { cn } from '@/utils/cn';
import { NotificationType } from '@/types/enums';
import type { GetNotificationDto } from '@/types/api';

/** Emoji + tint per notification type (matches the backend NotificationType enum). */
function iconFor(type: NotificationType): { glyph: string; tint: string } {
  switch (type) {
    case NotificationType.StreakReminder:
    case NotificationType.StreakLost:
      return { glyph: '🔥', tint: 'bg-orange-500/15' };
    case NotificationType.GroupPost:
      return { glyph: '📝', tint: 'bg-sky-500/15' };
    case NotificationType.GroupComment:
      return { glyph: '💬', tint: 'bg-sky-500/15' };
    case NotificationType.DuelResult:
      return { glyph: '⚔️', tint: 'bg-reel-red/15' };
    case NotificationType.WeeklyMovieResult:
      return { glyph: '🏆', tint: 'bg-amber-500/15' };
    case NotificationType.CountryUnlocked:
      return { glyph: '🌍', tint: 'bg-emerald-500/15' };
    case NotificationType.FollowRequest:
      return { glyph: '🙋', tint: 'bg-violet-500/15' };
    case NotificationType.FollowAccepted:
      return { glyph: '✅', tint: 'bg-emerald-500/15' };
    default:
      return { glyph: '🔔', tint: 'bg-white/10' };
  }
}

/** Where a notification navigates on click, or null to skip (no clear destination). */
function destinationFor(n: GetNotificationDto): string | null {
  // Prefer an explicit internal path the backend attached.
  if (n.actionUrl && n.actionUrl.startsWith('/')) return n.actionUrl;

  switch (n.type) {
    case NotificationType.DuelResult:
    case NotificationType.WeeklyMovieResult:
      return paths.duel;
    case NotificationType.CountryUnlocked:
      return paths.map;
    case NotificationType.StreakReminder:
    case NotificationType.StreakLost:
      return paths.streak;
    // GroupPost/GroupComment carry a post id (no route we can resolve) and System has
    // no inherent target — skip navigation unless an actionUrl was provided above.
    default:
      return null;
  }
}

export default function NotificationBell() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // Infinite scroll within the dropdown: reveal the full list in chunks as the user
  // scrolls (the endpoint returns everything, so "load more" is client-side).
  const PAGE = 20;
  const [visibleCount, setVisibleCount] = useState(PAGE);

  const unread = useQuery({
    queryKey: ['notif-unread'],
    queryFn: () => notificationsService.unreadCount(),
    staleTime: 30_000,
  });

  const list = useQuery({
    queryKey: ['notif-list'],
    queryFn: () => notificationsService.list(),
    enabled: open,
    staleTime: 15_000,
  });

  const markAll = useMutation({
    mutationFn: () => notificationsService.markAllRead(),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notif-unread'] }),
  });

  // Live updates over SignalR: refresh the badge (and the list if open) on each push.
  useEffect(() => {
    void startNotificationsHub((n) => {
      qc.invalidateQueries({ queryKey: ['notif-unread'] });
      qc.invalidateQueries({ queryKey: ['notif-list'] });
      toast.info(n.title);
    });
    return () => {
      void stopNotificationsHub();
    };
  }, [qc]);

  // Close on outside click.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const count = unread.data ?? 0;

  const toggle = () => {
    if (open) {
      setOpen(false);
      return;
    }
    setOpen(true);
    setVisibleCount(PAGE); // start from the top each time it opens
    // Opening clears the badge (mark everything read); the list keeps its highlights
    // for this viewing since we don't refetch it here.
    if (count > 0) markAll.mutate();
  };

  // Reveal another chunk when the user nears the bottom of the scroll area.
  const onScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 120) {
      setVisibleCount((c) => Math.min(c + PAGE, list.data?.length ?? c));
    }
  };

  const onItemClick = (n: GetNotificationDto) => {
    const dest = destinationFor(n);
    setOpen(false);
    if (dest) navigate(dest);
  };

  const all = list.data ?? [];
  const items = all.slice(0, visibleCount);
  const hasMore = visibleCount < all.length;

  return (
    <div ref={ref} className="relative">
      <button
        onClick={toggle}
        aria-label="Notifications"
        className="relative flex h-9 w-9 items-center justify-center rounded-full text-white/60 transition-colors hover:bg-white/5 hover:text-white"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 01-3.4 0" />
        </svg>
        {count > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-reel-red px-1 text-[10px] font-bold leading-none text-white shadow-glow-sm">
            {count > 9 ? '9+' : count}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={{ duration: 0.16 }}
            className="absolute right-0 z-50 mt-2 w-80 overflow-hidden rounded-2xl border border-white/10 bg-noir-200 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
              <h3 className="text-sm font-semibold text-white">Notifications</h3>
            </div>

            <div className="max-h-96 overflow-y-auto" onScroll={onScroll}>
              {list.isLoading ? (
                <div className="space-y-2 p-3">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="h-12 animate-pulse rounded-lg bg-white/5" />
                  ))}
                </div>
              ) : items.length === 0 ? (
                <p className="px-4 py-10 text-center text-sm text-white/40">You’re all caught up.</p>
              ) : (
                <ul>
                  {items.map((n) => {
                    const { glyph, tint } = iconFor(n.type);
                    const clickable = destinationFor(n) != null;
                    return (
                      <li key={n.id}>
                        <button
                          type="button"
                          onClick={() => onItemClick(n)}
                          className={cn(
                            'flex w-full items-start gap-3 px-4 py-3 text-left transition-colors',
                            clickable ? 'hover:bg-white/5' : 'cursor-default',
                            !n.isRead && 'bg-reel-red/[0.06]',
                          )}
                        >
                          <span className={cn('mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-base', tint)}>
                            {glyph}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex items-baseline justify-between gap-2">
                              <span className="truncate text-sm font-medium text-white/90">{n.title}</span>
                              <span className="shrink-0 text-[11px] text-white/35">{timeAgo(n.createdAt)}</span>
                            </span>
                            <span className="mt-0.5 block line-clamp-2 text-xs text-white/55">{n.message}</span>
                          </span>
                          {!n.isRead && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-reel-red" />}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}

              {hasMore && (
                <button
                  type="button"
                  onClick={() => setVisibleCount((c) => Math.min(c + PAGE, all.length))}
                  className="w-full border-t border-white/5 py-2.5 text-center text-xs text-white/45 transition-colors hover:text-white/75"
                >
                  Load more
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
