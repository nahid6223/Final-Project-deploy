import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import Modal from '@/components/ui/Modal';
import Avatar from '@/components/common/Avatar';
import PaginationBar from '@/components/common/PaginationBar';
import { usersService } from '@/api/services';
import { useCurrentUserId } from '@/hooks/useCurrentUserId';
import { extractApiError } from '@/api/axiosConfig';
import { toast } from '@/store/uiStore';
import { paths } from '@/routes/paths';
import { cn } from '@/utils/cn';
import type { FollowUserDto, Guid } from '@/types/api';

type Mode = 'followers' | 'following';

/** Modal listing a profile's followers or the users it follows, with per-row follow toggles. */
export default function FollowListModal({
  open,
  mode,
  userId,
  onClose,
}: {
  open: boolean;
  mode: Mode;
  userId: Guid;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const currentUserId = useCurrentUserId();
  const [page, setPage] = useState(1);

  // Reset to page 1 whenever the modal opens or switches list/user.
  useEffect(() => {
    if (open) setPage(1);
  }, [open, mode, userId]);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['follow-list', mode, userId, page],
    queryFn: () =>
      mode === 'followers'
        ? usersService.followers(userId, { page, pageSize: 20 })
        : usersService.following(userId, { page, pageSize: 20 }),
    enabled: open,
    placeholderData: keepPreviousData,
  });

  const toggle = useMutation({
    mutationFn: ({ id, following }: { id: Guid; following: boolean }) =>
      following ? usersService.unfollow(id) : usersService.follow(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['follow-list'] });
      qc.invalidateQueries({ queryKey: ['profile'] }); // counts / isFollowedByMe on any open profile
    },
    onError: (e) => toast.error(extractApiError(e).message ?? 'Could not update follow.'),
  });

  const openUser = (id: Guid) => {
    onClose();
    navigate(paths.user(id));
  };

  const items = data?.items ?? [];

  return (
    <Modal open={open} onClose={onClose} title={mode === 'followers' ? 'Followers' : 'Following'} size="sm">
      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-12 animate-pulse rounded-lg bg-white/5" />
          ))}
        </div>
      ) : isError ? (
        <p className="py-6 text-center text-sm text-white/50">Couldn’t load this list.</p>
      ) : items.length === 0 ? (
        <p className="py-8 text-center text-sm text-white/45">
          {mode === 'followers' ? 'No followers yet.' : 'Not following anyone yet.'}
        </p>
      ) : (
        <>
          <ul className="space-y-1">
            {items.map((u: FollowUserDto) => {
              const isSelf = u.id === currentUserId;
              return (
                <li key={u.id} className="flex items-center gap-3 rounded-lg p-1.5">
                  <button type="button" onClick={() => openUser(u.id)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                    <Avatar name={u.username} src={u.profilePictureUrl} size="md" />
                    <span className="truncate text-sm font-medium text-white/90 transition-colors hover:text-white">
                      {u.username}
                    </span>
                  </button>
                  {!isSelf && (
                    <button
                      type="button"
                      disabled={toggle.isPending}
                      onClick={() => toggle.mutate({ id: u.id, following: u.isFollowedByMe })}
                      className={cn(
                        'shrink-0 rounded-full border px-3 py-1 text-xs font-semibold transition-colors disabled:opacity-50',
                        u.isFollowedByMe
                          ? 'border-white/15 text-white/70 hover:border-white/30 hover:text-white'
                          : 'border-reel-red/60 bg-reel-red/15 text-white hover:bg-reel-red/25',
                      )}
                    >
                      {u.isFollowedByMe ? 'Following' : 'Follow'}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
          <PaginationBar page={data!.page} totalPages={data!.totalPages} onPage={setPage} className="pt-4" />
        </>
      )}
    </Modal>
  );
}
