import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Modal, ShinyButton, TextField } from '@/components/ui';
import MediaUploadField from '@/components/common/MediaUploadField';
import { uploadsService } from '@/api/services';
import { toast } from '@/store/uiStore';
import { extractApiError } from '@/api/axiosConfig';
import { paths } from '@/routes/paths';
import { cn } from '@/utils/cn';
import { GroupVisibility } from '@/types/enums';
import type { FileUploadResult } from '@/types/api';
import { useCreateGroup } from './hooks';

/** Create a group. Name required; description + avatar optional; Public or Private. */
export default function CreateGroupModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const create = useCreateGroup();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [avatar, setAvatar] = useState<FileUploadResult | null>(null);
  const [visibility, setVisibility] = useState<GroupVisibility>(GroupVisibility.Public);
  const [error, setError] = useState<string>();

  const close = () => {
    if (create.isPending) return;
    setError(undefined);
    onClose();
  };

  const submit = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Group name is required.');
      return;
    }
    create.mutate(
      { name: trimmed, description: description.trim() || null, avatarUrl: avatar?.url ?? null, visibility },
      {
        onSuccess: (g) => {
          toast.success('Group created!');
          onClose();
          navigate(paths.group(g.id));
        },
        onError: (e) => setError(extractApiError(e).message ?? 'Something went wrong.'),
      },
    );
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title="Create a group"
      footer={
        <>
          <ShinyButton variant="ghost" size="sm" onClick={close} disabled={create.isPending}>Cancel</ShinyButton>
          <ShinyButton variant="solid" size="sm" onClick={submit} disabled={create.isPending}>
            {create.isPending ? 'Creating…' : 'Create'}
          </ShinyButton>
        </>
      }
    >
      <div className="space-y-4">
        <TextField
          label="Name"
          placeholder="e.g. Nolan Fanatics"
          value={name}
          onChange={(e) => { setName(e.target.value); setError(undefined); }}
          maxLength={80}
          autoFocus
        />
        <div className="w-full">
          <label className="mb-1.5 block text-[13px] font-medium text-white/70">Description</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What is this group about?"
            rows={3}
            maxLength={300}
            className="w-full resize-none rounded-xl border border-white/10 bg-noir-200/60 px-3.5 py-2.5 text-sm text-white placeholder:text-white/30 transition-colors focus:border-reel-red/60 focus:shadow-glow-sm focus:outline-none"
          />
        </div>
        <div>
          <label className="mb-1.5 block text-[13px] font-medium text-white/70">Group picture (optional)</label>
          {/* Same S3 upload used for profile pictures / message attachments — uploads on select and
              stores the returned public URL as the group avatar (image-only). */}
          <MediaUploadField
            upload={(file, onProgress) => uploadsService.avatar(file, onProgress)}
            value={avatar}
            onChange={setAvatar}
            disabled={create.isPending}
          />
        </div>

        <div>
          <label className="mb-1.5 block text-[13px] font-medium text-white/70">Visibility</label>
          <div className="grid grid-cols-2 gap-2">
            {[
              { v: GroupVisibility.Public, label: 'Public', hint: 'Anyone can find & join' },
              { v: GroupVisibility.Private, label: 'Private', hint: 'Invite link only' },
            ].map((opt) => (
              <button
                key={opt.v}
                type="button"
                onClick={() => setVisibility(opt.v)}
                className={cn(
                  'rounded-xl border px-3 py-2.5 text-left transition-colors',
                  visibility === opt.v ? 'border-reel-red/60 bg-reel-red/10' : 'border-white/10 hover:border-white/25',
                )}
              >
                <span className="block text-sm font-semibold text-white">{opt.label}</span>
                <span className="block text-xs text-white/45">{opt.hint}</span>
              </button>
            ))}
          </div>
        </div>

        {error && (
          <p className="text-xs text-reel-red-soft">
            {error}
            {/upgrade/i.test(error) && (
              <button
                type="button"
                onClick={() => { onClose(); navigate(paths.pricing); }}
                className="ml-1.5 font-semibold text-amber-300 underline underline-offset-2 hover:text-amber-200"
              >
                View plans →
              </button>
            )}
          </p>
        )}
      </div>
    </Modal>
  );
}
