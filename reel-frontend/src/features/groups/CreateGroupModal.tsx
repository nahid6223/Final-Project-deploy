import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Modal, ShinyButton, TextField } from '@/components/ui';
import { toast } from '@/store/uiStore';
import { extractApiError } from '@/api/axiosConfig';
import { paths } from '@/routes/paths';
import { useCreateGroup, useUpdateGroup, useDeleteGroup } from './hooks';
import type { GetGroupDto } from '@/types/api';

/**
 * Create OR edit a group. Pass `group` to edit (adds a Delete action); omit it to
 * create. Name required; description + icon URL optional.
 */
export default function CreateGroupModal({
  open,
  onClose,
  group,
}: {
  open: boolean;
  onClose: () => void;
  group?: GetGroupDto;
}) {
  const editing = !!group;
  const navigate = useNavigate();
  const create = useCreateGroup();
  const update = useUpdateGroup(group?.id ?? '');
  const remove = useDeleteGroup();
  const busy = create.isPending || update.isPending || remove.isPending;

  const [name, setName] = useState(group?.name ?? '');
  const [description, setDescription] = useState(group?.description ?? '');
  const [iconUrl, setIconUrl] = useState(group?.iconUrl ?? '');
  const [error, setError] = useState<string>();
  const [confirmDelete, setConfirmDelete] = useState(false);

  const close = () => {
    if (busy) return;
    setError(undefined);
    setConfirmDelete(false);
    onClose();
  };

  const submit = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Group name is required.');
      return;
    }
    const payload = {
      name: trimmed,
      description: description.trim() || null,
      iconUrl: iconUrl.trim() || null,
    };
    const opts = {
      onSuccess: () => {
        toast.success(editing ? 'Group updated.' : 'Group created!');
        close();
      },
      onError: (e: unknown) => setError(extractApiError(e).message ?? 'Something went wrong.'),
    };
    if (editing) update.mutate(payload, opts);
    else create.mutate(payload, opts);
  };

  const onDelete = () =>
    remove.mutate(group!.id, {
      onSuccess: () => {
        toast.success('Group deleted.');
        onClose();
        navigate(paths.groups);
      },
      onError: (e) => setError(extractApiError(e).message ?? 'Could not delete the group.'),
    });

  return (
    <Modal
      open={open}
      onClose={close}
      title={editing ? 'Edit group' : 'Create a group'}
      footer={
        <>
          {editing && (
            <button
              onClick={() => setConfirmDelete(true)}
              disabled={busy}
              className="mr-auto text-sm font-medium text-reel-red-soft transition-colors hover:text-reel-red disabled:opacity-40"
            >
              Delete
            </button>
          )}
          <ShinyButton variant="ghost" size="sm" onClick={close} disabled={busy}>
            Cancel
          </ShinyButton>
          <ShinyButton variant="solid" size="sm" onClick={submit} disabled={busy}>
            {busy ? 'Saving…' : editing ? 'Save' : 'Create'}
          </ShinyButton>
        </>
      }
    >
      {confirmDelete ? (
        <div className="space-y-4">
          <p className="text-sm text-white/75">
            Delete <span className="font-semibold text-white">{group!.name}</span>? This removes all its posts
            and comments and can’t be undone.
          </p>
          {error && <p className="text-xs text-reel-red-soft">{error}</p>}
          <div className="flex justify-end gap-3">
            <ShinyButton variant="ghost" size="sm" onClick={() => setConfirmDelete(false)} disabled={busy}>
              Keep group
            </ShinyButton>
            <ShinyButton variant="solid" size="sm" onClick={onDelete} disabled={busy}>
              {remove.isPending ? 'Deleting…' : 'Delete group'}
            </ShinyButton>
          </div>
        </div>
      ) : (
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
              value={description ?? ''}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What is this group about?"
              rows={3}
              maxLength={300}
              className="w-full resize-none rounded-xl border border-white/10 bg-noir-200/60 px-3.5 py-2.5 text-sm text-white placeholder:text-white/30 transition-colors focus:border-reel-red/60 focus:shadow-glow-sm focus:outline-none"
            />
          </div>
          <TextField
            label="Icon URL (optional)"
            placeholder="https://…"
            value={iconUrl ?? ''}
            onChange={(e) => setIconUrl(e.target.value)}
          />
          {error && <p className="text-xs text-reel-red-soft">{error}</p>}
        </div>
      )}
    </Modal>
  );
}
