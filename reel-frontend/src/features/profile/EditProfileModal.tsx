import { useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Modal, ShinyButton, TextField } from '@/components/ui';
import { usersService, inventoryService, uploadsService, invalidateQuests } from '@/api/services';
import { extractApiError } from '@/api/axiosConfig';
import { toast } from '@/store/uiStore';
import { useAuthStore } from '@/store/authStore';
import { useCurrentUserId } from '@/hooks/useCurrentUserId';
import { cn } from '@/utils/cn';
import { StoreItemType } from '@/types/enums';
import type { PublicProfileDto } from '@/types/api';
import { frameRingClass } from './frameStyles';
import FramedAvatar from '@/components/common/FramedAvatar';

// The backend Bio column is unbounded (nvarchar(max)), so we cap length client-side for sane UX.
const BIO_MAX = 300;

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
  const setStoreAvatar = useAuthStore((s) => s.setAvatar);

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
  const [bio, setBio] = useState(profile.bio ?? '');
  // undefined = "not chosen yet" → fall back to the currently-equipped frame on save.
  const [frameId, setFrameId] = useState<string | null | undefined>(undefined);
  const [error, setError] = useState<string>();

  // Avatar file upload (replaces the old URL field). Uploads to S3 immediately on pick, then
  // stores the returned URL in avatarUrl so Save persists it via updateMe (same as before).
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const onAvatarFile = async (file?: File) => {
    if (!file) return;
    setUploadError(null);
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setUploadError('Use an image (jpg, png or webp).');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setUploadError('Image is too large (max 5 MB).');
      return;
    }
    setUploadPct(0);
    try {
      const res = await uploadsService.avatar(file, setUploadPct);
      setAvatarUrl(res.url);
    } catch (e) {
      const msg = extractApiError(e).message ?? 'Upload failed. Please try again.';
      setUploadError(msg);
      toast.error(msg);
    } finally {
      setUploadPct(null);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const selectedFrameId = frameId === undefined ? equippedFrameId : frameId;

  const save = useMutation({
    mutationFn: () =>
      usersService.updateMe({
        profilePictureUrl: avatarUrl.trim(),
        username: username.trim() !== profile.username ? username.trim() : undefined,
        // Always sent (empty string clears the bio; backend treats null as "leave unchanged").
        bio: bio.trim(),
        updateFrame: true,
        equippedFrameInventoryId: selectedFrameId,
      }),
    onSuccess: () => {
      // Push the new avatar into the auth store so the navbar updates instantly (before the
      // ['me'] refetch below even lands). Empty string → null so it falls back to the initial.
      setStoreAvatar(avatarUrl.trim() || null);
      qc.invalidateQueries({ queryKey: ['profile', profile.id] });
      qc.invalidateQueries({ queryKey: ['minimal-profile', profile.id] });
      qc.invalidateQueries({ queryKey: ['me'] });
      qc.invalidateQueries({ queryKey: ['inventory', userId] });
      // Setting a bio + picture completes the one-time "Picture perfect" (CompleteProfile) quest.
      invalidateQuests(qc);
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
          <FramedAvatar frameName={frames.find((f) => f.id === selectedFrameId)?.storeItemName} sizeClass="h-20 w-20">
            <div className="absolute inset-0 flex items-center justify-center font-display text-2xl font-extrabold text-white/90">
              {(previewName.charAt(0) || '?').toUpperCase()}
            </div>
            {avatarUrl.trim() && (
              <img src={avatarUrl.trim()} alt="" className="relative h-full w-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
            )}
          </FramedAvatar>
          <div className="min-w-0 flex-1">
            <label className="mb-1.5 block text-[13px] font-medium text-white/70">Profile picture</label>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => onAvatarFile(e.target.files?.[0])}
            />
            {uploadPct !== null ? (
              <div className="rounded-lg border border-white/10 bg-white/[0.03] p-2.5">
                <p className="mb-1 text-xs text-white/60">Uploading… {uploadPct}%</p>
                <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full rounded-full bg-reel-red transition-[width] duration-150" style={{ width: `${uploadPct}%` }} />
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <ShinyButton type="button" variant="ghost" size="sm" onClick={() => fileRef.current?.click()}>
                  {avatarUrl ? 'Change photo' : 'Upload photo'}
                </ShinyButton>
                {avatarUrl && (
                  <button type="button" onClick={() => setAvatarUrl('')} className="text-xs text-white/40 transition-colors hover:text-reel-red-soft">
                    Remove
                  </button>
                )}
              </div>
            )}
            <p className="mt-1.5 text-[11px] text-white/35">JPG, PNG or WebP · up to 5 MB</p>
            {uploadError && <p className="mt-1 text-xs text-reel-red-soft">{uploadError}</p>}
          </div>
        </div>

        <TextField
          label="Username"
          value={username}
          onChange={(e) => { setUsername(e.target.value); setError(undefined); }}
          maxLength={32}
        />

        {/* Bio */}
        <div>
          <div className="mb-1.5 flex items-baseline justify-between">
            <label htmlFor="bio" className="block text-[13px] font-medium text-white/70">Bio</label>
            <span className={cn('text-[11px] tabular-nums', bio.length >= BIO_MAX ? 'text-reel-red-soft' : 'text-white/35')}>
              {bio.length}/{BIO_MAX}
            </span>
          </div>
          <textarea
            id="bio"
            value={bio}
            onChange={(e) => setBio(e.target.value.slice(0, BIO_MAX))}
            maxLength={BIO_MAX}
            rows={3}
            placeholder="Tell people a little about yourself…"
            className="w-full resize-none rounded-xl border border-white/10 bg-noir-200/60 px-3.5 py-2.5 text-sm text-white placeholder:text-white/30 transition-colors focus:border-reel-red/60 focus:shadow-glow-sm focus:outline-none"
          />
        </div>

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
