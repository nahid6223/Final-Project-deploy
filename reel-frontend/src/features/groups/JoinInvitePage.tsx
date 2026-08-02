import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import EmptyState from '@/components/common/EmptyState';
import { ShinyButton } from '@/components/ui';
import { groupsService } from '@/api/services';
import { extractApiError } from '@/api/axiosConfig';
import { useCurrentUserId } from '@/hooks/useCurrentUserId';
import { paths } from '@/routes/paths';

/** Landing for /groups/join/:code — redeems an invite and drops the user into the group. */
export default function JoinInvitePage() {
  const { code } = useParams<{ code: string }>();
  const navigate = useNavigate();
  const currentUserId = useCurrentUserId();
  const [error, setError] = useState<string>();
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current || !code) return;
    ran.current = true;

    if (!currentUserId) {
      // Not signed in — bounce to login, come back to this invite after.
      navigate(`${paths.login}?from=${encodeURIComponent(paths.groupInvite(code))}`, { replace: true });
      return;
    }

    groupsService
      .joinByInvite(code)
      .then((g) => navigate(paths.group(g.id), { replace: true }))
      .catch((e) => setError(extractApiError(e).message ?? 'This invite is invalid or has expired.'));
  }, [code, currentUserId, navigate]);

  return (
    <div className="mx-auto max-w-lg px-6 pt-24">
      {error ? (
        <EmptyState
          title="Couldn’t join"
          description={error}
          action={<ShinyButton size="sm" onClick={() => navigate(paths.groups)}>Browse groups</ShinyButton>}
        />
      ) : (
        <div className="flex flex-col items-center gap-3 text-center text-white/60">
          <span className="h-2 w-2 animate-pulse rounded-full bg-reel-red shadow-glow-sm" />
          Joining group…
        </div>
      )}
    </div>
  );
}
