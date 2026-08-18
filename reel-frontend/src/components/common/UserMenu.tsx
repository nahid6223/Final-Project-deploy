import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import Avatar from '@/components/common/Avatar';
import { useAuth } from '@/hooks/useAuth';
import { usersService } from '@/api/services';
import { useAuthStore } from '@/store/authStore';
import { paths } from '@/routes/paths';
import RoomEntryModal from '@/features/watchRoom/RoomEntryModal';

/** Avatar button + dropdown for authenticated users. */
export default function UserMenu() {
  const { user, isAdmin, roles, logout } = useAuth();
  const setAvatar = useAuthStore((s) => s.setAvatar);

  // The auth store's user comes from the JWT (no avatar). Sync the avatar in from the
  // shared ['me'] profile query — it populates the navbar avatar on load and, because
  // the Edit-Profile save invalidates ['me'], refreshes it after an avatar change too.
  const { data: me } = useQuery({
    queryKey: ['me'],
    queryFn: () => usersService.getMe(),
    staleTime: 30_000,
  });
  useEffect(() => {
    if (me) setAvatar(me.profilePictureUrl ?? null);
  }, [me?.profilePictureUrl, setAvatar]);
  // Moderators have access to a subset of the admin panel (Users, Channels), so they
  // see the link too. Server + route guards still enforce the per-section access.
  const canAccessAdmin = isAdmin || roles.includes('Moderator');
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [roomOpen, setRoomOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const go = (to: string) => {
    setOpen(false);
    navigate(to);
  };

  const items: Array<{ label: string; to?: string; action?: () => void; danger?: boolean; admin?: boolean }> = [
    { label: 'Profile', to: paths.profile },
    { label: 'Room', action: () => { setOpen(false); setRoomOpen(true); } },
    { label: 'Watchlist', to: paths.watchlist },
    { label: 'My Reviews', to: paths.reviews },
    { label: 'Settings', to: paths.settings },
    { label: 'Admin Panel', to: paths.admin, admin: true },
    { label: 'Sign out', action: () => { setOpen(false); logout(); navigate(paths.home); }, danger: true },
  ];

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className="rounded-full transition-transform hover:scale-105"
        aria-label="Account menu"
      >
        {/* Renders the avatar <img> when a URL is present; falls back to the initial otherwise. */}
        <Avatar name={user?.username || user?.email} src={user?.profilePictureUrl} size="sm" />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ duration: 0.16 }}
            className="glass absolute right-0 mt-2 w-52 overflow-hidden rounded-2xl p-1.5 shadow-2xl"
          >
            <div className="border-b border-white/10 px-3 py-2">
              <p className="truncate text-sm font-medium text-white">{user?.username || 'You'}</p>
              <p className="truncate text-xs text-white/40">{user?.email}</p>
            </div>
            <div className="py-1">
              {items
                .filter((it) => !it.admin || canAccessAdmin)
                .map((it) => (
                  <button
                    key={it.label}
                    onClick={() => (it.to ? go(it.to) : it.action?.())}
                    className={`block w-full rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                      it.danger
                        ? 'text-reel-red-soft hover:bg-reel-red/10'
                        : 'text-white/75 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    {it.label}
                  </button>
                ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <RoomEntryModal open={roomOpen} onClose={() => setRoomOpen(false)} />
    </div>
  );
}
