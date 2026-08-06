import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { usersService } from '@/api/services';
import { paths } from '@/routes/paths';
import TokenIcon from '@/components/ui/TokenIcon';

/**
 * Compact sitewide token balance for the navbar. Shares the ['me'] query key with the Store,
 * so any action that invalidates ['me'] (e.g. a Store purchase) updates this instantly; the
 * default refetch-on-window-focus also surfaces background changes (e.g. duel rewards) when the
 * user returns to the tab. Clicking it jumps to the Store. Amber accent matches the Store balance.
 */
export default function TokenBadge() {
  const navigate = useNavigate();
  const { data, isLoading } = useQuery({
    queryKey: ['me'],
    queryFn: () => usersService.getMe(),
    staleTime: 30_000,
  });
  const tokens = data?.tokens ?? 0;

  return (
    <button
      type="button"
      onClick={() => navigate(paths.store)}
      title="Your tokens"
      aria-label={`${tokens} tokens — open Store`}
      className="flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-400/10 px-2.5 py-1.5 text-sm font-semibold text-amber-200 transition-colors hover:border-amber-400/50 hover:text-amber-100"
    >
      <TokenIcon className="h-4 w-4 shrink-0 text-amber-300" />
      <span className="tabular-nums">{isLoading ? '—' : tokens.toLocaleString()}</span>
    </button>
  );
}
