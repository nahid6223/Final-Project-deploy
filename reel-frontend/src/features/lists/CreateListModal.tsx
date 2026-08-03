import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Modal, ShinyButton, TextField } from '@/components/ui';
import { toast } from '@/store/uiStore';
import { extractApiError } from '@/api/axiosConfig';
import { paths } from '@/routes/paths';
import type { UserListSummaryDto } from '@/types/api';
import { useCreateList } from './hooks';

/** Create a custom list. Name required; description optional. */
export default function CreateListModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated?: (list: UserListSummaryDto) => void;
}) {
  const navigate = useNavigate();
  const create = useCreateList();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string>();

  const close = () => {
    if (create.isPending) return;
    setName('');
    setDescription('');
    setError(undefined);
    onClose();
  };

  const submit = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError('List name is required.');
      return;
    }
    create.mutate(
      { name: trimmed, description: description.trim() || null },
      {
        onSuccess: (list) => {
          toast.success('List created!');
          setName('');
          setDescription('');
          setError(undefined);
          onCreated?.(list);
          onClose();
        },
        onError: (e) => setError(extractApiError(e).message ?? 'Something went wrong.'),
      },
    );
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title="Create a list"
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
          placeholder="e.g. Rainy-day noir"
          value={name}
          onChange={(e) => { setName(e.target.value); setError(undefined); }}
          maxLength={80}
          autoFocus
        />
        <div className="w-full">
          <label className="mb-1.5 block text-[13px] font-medium text-white/70">Description (optional)</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What's this list about?"
            rows={3}
            maxLength={300}
            className="w-full resize-none rounded-xl border border-white/10 bg-noir-200/60 px-3.5 py-2.5 text-sm text-white placeholder:text-white/30 transition-colors focus:border-reel-red/60 focus:shadow-glow-sm focus:outline-none"
          />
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
