import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import Modal from '@/components/ui/Modal';
import Avatar from '@/components/common/Avatar';
import PaginationBar from '@/components/common/PaginationBar';
import { usersService } from '@/api/services';
import { extractApiError } from '@/api/axiosConfig';
import { toast } from '@/store/uiStore';
import { paths } from '@/routes/paths';
import { cn } from '@/utils/cn';
import type { FollowRequestDto, Guid } from '@/types/api';

/**
 * Incoming follow requests for a PRIVATE account. Each row can be accepted
 * (the requester becomes an accepted follower and gains access) or rejected
 * (the pending request is removed with no follow created).
 */
export default function FollowRequestsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [page, setPage] = useState(1);

  useEffect(() => {
    if (open) setPage(1);
  }, [open]);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['follow-requests', page],
    queryFn: () => usersService.followRequests({ page, pageSize: 20 }),
    enabled: open,
    placeholderData: keepPreviousData,
  });

  const respond = useMutation({
    mutationFn: ({ id, accept }: { id: Guid; accept: boolean }) =>
      accept ? usersService.acceptFollowRequest(id) : usersService.rejectFollowRequest(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['follow-requests'] });
      qc.invalidateQueries({ queryKey: ['follow-request-count'] });
      qc.invalidateQueries({ queryKey: ['profile'] }); // followers count / lists
      qc.invalidateQueries({ queryKey: ['follow-list'] });
    },
    onError: (e) => toast.error(extractApiError(e).message ?? 'Could not update the request.'),
  });

  const openUser = (id: Guid) => {
    onClose();
    navigate(paths.user(id));
  };

  const items = data?.items ?? [];

  return (
    <Modal open={open} onClose={onClose} title="Follow requests" size="sm">
      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-12 animate-pulse rounded-lg bg-white/5" />
          ))}
        </div>
      ) : isError ? (
        <p className="py-6 text-center text-sm text-white/50">Couldn’t load requests.</p>
      ) : items.length === 0 ? (
        <p className="py-8 text-center text-sm text-white/45">No pending requests.</p>
      ) : (
        <>
          <ul className="space-y-1">
            {items.map((u: FollowRequestDto) => (
              <li key={u.requesterId} className="flex items-center gap-3 rounded-lg p-1.5">
                <button
                  type="button"
                  onClick={() => openUser(u.requesterId)}
                  className="flex min-w-0 flex-1 items-center gap-3 text-left"
                >
                  <Avatar name={u.username} src={u.profilePictureUrl} size="md" />
                  <span className="truncate text-sm font-medium text-white/90 transition-colors hover:text-white">
                    {u.username}
                  </span>
                </button>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    disabled={respond.isPending}
                    onClick={() => respond.mutate({ id: u.requesterId, accept: true })}
                    className={cn(
                      'rounded-full border border-reel-red/60 bg-reel-red/15 px-3 py-1 text-xs font-semibold text-white transition-colors hover:bg-reel-red/25 disabled:opacity-50',
                    )}
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    disabled={respond.isPending}
                    onClick={() => respond.mutate({ id: u.requesterId, accept: false })}
                    className="rounded-full border border-white/15 px-3 py-1 text-xs font-semibold text-white/70 transition-colors hover:border-white/30 hover:text-white disabled:opacity-50"
                  >
                    Reject
                  </button>
                </div>
              </li>
            ))}
          </ul>
          <PaginationBar page={data!.page} totalPages={data!.totalPages} onPage={setPage} className="pt-4" />
        </>
      )}
    </Modal>
  );
}
