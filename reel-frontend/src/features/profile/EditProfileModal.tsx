import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Modal, ShinyButton, TextField } from '@/components/ui';
import { usersService, inventoryService } from '@/api/services';
import { extractApiError } from '@/api/axiosConfig';
import { toast } from '@/store/uiStore';
import { useCurrentUserId } from '@/hooks/useCurrentUserId';
import { cn } from '@/utils/cn';
import { StoreItemType } from '@/types/enums';
import type { PublicProfileDto } from '@/types/api';
import { frameRingClass } from './frameStyles';

/** Edit the current user's profile-specific fields (avatar URL, username, equipped frame).
 *  Account / notification / subscription settings stay on the separate Settings page. */
export default function EditProfileModal({
  open,
  onClose,
  profile,
}: {
  open: boolean;
  onClose: () => void;
  profile: PublicProfileDto;
}) {
  const qc = useQueryClient();
  const userId = useCurrentUserId();

  // Owned frames (to select from) + which one is currently equipped.
  const inventory = useQuery({
    queryKey: ['inventory', userId],
    queryFn: () => inventoryService.byUser(userId!),
    enabled: !!userId && open,
  });
  const frames = useMemo(
    () => (inventory.data ?? []).filter((i) => i.storeItemType === StoreItemType.ProfileFrame),
    [inventory.data],
  );
  const equippedFrameId = frames.find((f) => f.isEquipped)?.id ?? null;

  const [avatarUrl, setAvatarUrl] = useState(profile.profilePictureUrl ?? '');
  const [username, setUsername] = useState(profile.username);
  // undefined = "not chosen yet" → fall back to the currently-equipped frame on save.
  const [frameId, setFrameId] = useState<string | null | undefined>(undefined);
  const [error, setError] = useState<string>();

  const selectedFrameId = frameId === undefined ? equippedFrameId : frameId;

  const save = useMutation({
    mutationFn: () =>
      usersService.updateMe({
        profilePictureUrl: avatarUrl.trim(),
        username: username.trim() !== profile.username ? username.trim() : undefined,
        updateFrame: true,
        equippedFrameInventoryId: selectedFrameId,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['profile', profile.id] });
      qc.invalidateQueries({ queryKey: ['minimal-profile', profile.id] });
      qc.invalidateQueries({ queryKey: ['me'] });
      qc.invalidateQueries({ queryKey: ['inventory', userId] });
      toast.success('Profile updated');
      onClose();
    },
    onError: (e) => setError(extractApiError(e).message ?? 'Something went wrong.'),
  });

  const close = () => {
    if (save.isPending) return;
    setError(undefined);
    onClose();
  };

  const submit = () => {
    const name = username.trim();
    if (!name) {
      setError('Username cannot be empty.');
      return;
    }
    // Format (only when actually changing) — mirrors the backend rule so the inline error matches.
    if (name !== profile.username) {
      if (!/^[a-zA-Z0-9]+$/.test(name)) {
        setError('Username can only contain letters and digits — no spaces or special characters.');
        return;
      }
      if (!/[a-zA-Z]/.test(name)) {
        setError('Username must contain at least one letter.');
        return;
      }
    }
    setError(undefined);
    save.mutate();
  };

  const previewName = username.trim() || profile.username;

  return (
    <Modal
      open={open}
      onClose={close}
      title="Edit profile"
      footer={
        <>
          <ShinyButton variant="ghost" size="sm" onClick={close} disabled={save.isPending}>Cancel</ShinyButton>
          <ShinyButton variant="solid" size="sm" onClick={submit} disabled={save.isPending}>
            {save.isPending ? 'Saving…' : 'Save'}
          </ShinyButton>
        </>
      }
    >
      <div className="space-y-4">
        {/* Live avatar + frame preview */}
        <div className="flex items-center gap-4">
          <div className={cn('relative h-20 w-20 shrink-0 overflow-hidden rounded-full bg-red-sheen', frameRingClass(frames.find((f) => f.id === selectedFrameId)?.storeItemName))}>
            <div className="absolute inset-0 flex items-center justify-center font-display text-2xl font-extrabold text-white/90">
              {(previewName.charAt(0) || '?').toUpperCase()}
            </div>
            {avatarUrl.trim() && (
              <img src={avatarUrl.trim()} alt="" className="relative h-full w-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <TextField label="Profile picture URL" placeholder="https://…" value={avatarUrl} onChange={(e) => setAvatarUrl(e.target.value)} />
          </div>
        </div>

        <TextField
          label="Username"
          value={username}
          onChange={(e) => { setUsername(e.target.value); setError(undefined); }}
          maxLength={32}
        />

        {/* Frame selector */}
        <div>
          <label className="mb-1.5 block text-[13px] font-medium text-white/70">Profile frame</label>
          {frames.length === 0 ? (
            <p className="text-xs text-white/40">You don’t own any frames yet — grab one in the Store.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              <FrameChip label="None" active={selectedFrameId == null} onClick={() => setFrameId(null)} />
              {frames.map((f) => (
                <FrameChip key={f.id} label={f.storeItemName} active={selectedFrameId === f.id} onClick={() => setFrameId(f.id)} ring={frameRingClass(f.storeItemName)} />
              ))}
            </div>
          )}
        </div>

        {error && <p className="text-xs text-reel-red-soft">{error}</p>}
      </div>
    </Modal>
  );
}

function FrameChip({ label, active, onClick, ring }: { label: string; active: boolean; onClick: () => void; ring?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors',
        active ? 'border-reel-red/60 bg-reel-red/15 text-white' : 'border-white/10 text-white/60 hover:border-white/25 hover:text-white',
      )}
    >
      <span className={cn('inline-block h-3.5 w-3.5 rounded-full bg-white/20', ring)} />
      {label}
    </button>
  );
}
