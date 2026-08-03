import { useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ShinyButton, TextField, Toggle, Modal } from '@/components/ui';
import { authService, usersService } from '@/api/services';
import { extractApiError } from '@/api/axiosConfig';
import { authActions } from '@/store/authStore';
import { toast } from '@/store/uiStore';
import { paths } from '@/routes/paths';
import SubscriptionSection from '@/features/subscription/SubscriptionSection';
import type { NotificationPreferences } from '@/types/api';

/* ------------------------------- Layout bits ------------------------------- */

function Section({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-white/5 bg-noir-100/40 p-6">
      <h2 className="font-display text-xl font-bold tracking-tight text-white">{title}</h2>
      {description && <p className="mt-1 text-sm text-white/50">{description}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

function ToggleRow({
  label,
  description,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <div className="min-w-0">
        <p className="text-sm font-medium text-white/85">{label}</p>
        {description && <p className="text-xs text-white/45">{description}</p>}
      </div>
      <Toggle checked={checked} onChange={onChange} disabled={disabled} ariaLabel={label} />
    </div>
  );
}

/* ------------------------------ Change password ---------------------------- */

function ChangePasswordForm() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () => authService.changePassword({ currentPassword: current, newPassword: next }),
    onSuccess: () => {
      toast.success('Password updated.');
      setCurrent('');
      setNext('');
      setConfirm('');
      setError(null);
    },
    onError: (e) => setError(extractApiError(e).message ?? 'Could not change password.'),
  });

  const mismatch = confirm.length > 0 && next !== confirm;
  const canSubmit = current.length > 0 && next.length > 0 && !mismatch && !mutation.isPending;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setError(null);
    mutation.mutate();
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <TextField
        label="Current password"
        type="password"
        name="current-password"
        autoComplete="current-password"
        value={current}
        onChange={(e) => setCurrent(e.target.value)}
      />
      <TextField
        label="New password"
        type="password"
        name="new-password"
        autoComplete="new-password"
        value={next}
        onChange={(e) => setNext(e.target.value)}
      />
      <TextField
        label="Confirm new password"
        type="password"
        name="confirm-password"
        autoComplete="new-password"
        value={confirm}
        onChange={(e) => setConfirm(e.target.value)}
        error={mismatch ? 'Passwords don’t match.' : undefined}
      />
      {error && <p className="text-xs text-reel-red-soft">{error}</p>}
      <ShinyButton type="submit" disabled={!canSubmit}>
        {mutation.isPending ? 'Updating…' : 'Update password'}
      </ShinyButton>
    </form>
  );
}

/* ----------------------------- Deactivate account -------------------------- */

function DeactivateAccount() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () => authService.deactivate({ currentPassword: password }),
    onSuccess: () => {
      toast.success('Your account has been deactivated.');
      authActions.logout();
      navigate(paths.login);
    },
    onError: (e) => setError(extractApiError(e).message ?? 'Could not deactivate account.'),
  });

  const close = () => {
    if (mutation.isPending) return;
    setOpen(false);
    setPassword('');
    setError(null);
  };

  return (
    <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-white/50">
        Permanently deactivate your account. This can’t be undone.
      </p>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="shrink-0 rounded-full border border-reel-red/50 bg-reel-red/10 px-5 py-2.5 text-sm font-semibold text-reel-red-soft transition-colors hover:bg-reel-red/20"
      >
        Deactivate Account
      </button>

      <Modal
        open={open}
        onClose={close}
        title="Deactivate account"
        footer={
          <>
            <button
              type="button"
              onClick={close}
              disabled={mutation.isPending}
              className="rounded-full border border-white/15 px-5 py-2 text-sm font-medium text-white/80 transition-colors hover:border-white/30 hover:text-white disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                setError(null);
                mutation.mutate();
              }}
              disabled={password.length === 0 || mutation.isPending}
              className="rounded-full border border-reel-red/60 bg-reel-red/20 px-5 py-2 text-sm font-semibold text-white shadow-glow-sm transition-colors hover:bg-reel-red/30 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {mutation.isPending ? 'Deactivating…' : 'Permanently deactivate'}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-sm text-white/70">
            This is <span className="font-semibold text-reel-red-soft">permanent and irreversible</span>. Your profile,
            reviews, and history will no longer be accessible. Enter your current password to confirm.
          </p>
          <TextField
            label="Current password"
            type="password"
            name="deactivate-password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={error ?? undefined}
          />
        </div>
      </Modal>
    </div>
  );
}

/* ------------------------------- Notifications ----------------------------- */

const NOTIFY_FIELDS: { key: keyof NotificationPreferences; label: string; description: string }[] = [
  { key: 'notifyStreakReminder', label: 'Streak reminders', description: 'Nudge me before my streak is at risk.' },
  { key: 'notifyStreakLost', label: 'Streak lost', description: 'Tell me when I lose my streak.' },
  { key: 'notifyGroupPost', label: 'Group posts', description: 'New posts in groups I’m in.' },
  { key: 'notifyGroupComment', label: 'Group comments', description: 'Replies and comments on group posts.' },
  { key: 'notifyDuelResult', label: 'Duel results', description: 'When a duel I’m in resolves.' },
  { key: 'notifyWeeklyMovieResult', label: 'Weekly movie results', description: 'The weekly movie vote outcome.' },
  { key: 'notifyCountryUnlocked', label: 'Country unlocked', description: 'When I unlock a new country on the map.' },
];

function NotificationsSection() {
  const qc = useQueryClient();
  const { data, isLoading, isError } = useQuery({
    queryKey: ['notification-preferences'],
    queryFn: () => usersService.getNotificationPreferences(),
    staleTime: 60_000,
  });

  const mutation = useMutation({
    mutationFn: (patch: Partial<NotificationPreferences>) => usersService.updateNotificationPreferences(patch),
    // Optimistic: flip the toggle immediately, roll back on failure.
    onMutate: async (patch) => {
      await qc.cancelQueries({ queryKey: ['notification-preferences'] });
      const prev = qc.getQueryData<NotificationPreferences>(['notification-preferences']);
      if (prev) qc.setQueryData(['notification-preferences'], { ...prev, ...patch });
      return { prev };
    },
    onError: (_e, _patch, ctx) => {
      if (ctx?.prev) qc.setQueryData(['notification-preferences'], ctx.prev);
      toast.error('Could not update preference.');
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['notification-preferences'] }),
  });

  if (isLoading) return <div className="h-40 animate-pulse rounded-xl bg-white/5" />;
  if (isError || !data) return <p className="text-sm text-white/50">Couldn’t load notification preferences.</p>;

  return (
    <div className="divide-y divide-white/5">
      {NOTIFY_FIELDS.map((f) => (
        <ToggleRow
          key={f.key}
          label={f.label}
          description={f.description}
          checked={data[f.key]}
          onChange={(next) => mutation.mutate({ [f.key]: next })}
          disabled={mutation.isPending}
        />
      ))}
    </div>
  );
}

/* --------------------------------- Privacy --------------------------------- */

function PrivacySection() {
  const qc = useQueryClient();
  const { data, isLoading, isError } = useQuery({
    queryKey: ['me'],
    queryFn: () => usersService.getMe(),
    staleTime: 60_000,
  });

  const [optimistic, setOptimistic] = useState<boolean | null>(null);

  const mutation = useMutation({
    mutationFn: (isPrivate: boolean) => usersService.updateMe({ isPrivate }),
    onSuccess: (_res, isPrivate) => {
      setOptimistic(isPrivate);
      qc.invalidateQueries({ queryKey: ['me'] });
      qc.invalidateQueries({ queryKey: ['profile'] }); // public profile view reflects the change
    },
    onError: () => {
      setOptimistic(null);
      toast.error('Could not update privacy setting.');
    },
  });

  if (isLoading) return <div className="h-12 animate-pulse rounded-xl bg-white/5" />;
  if (isError || !data) return <p className="text-sm text-white/50">Couldn’t load privacy settings.</p>;

  const isPrivate = optimistic ?? data.isPrivate;

  return (
    <ToggleRow
      label="Make my profile private"
      description="When on, only you can see your profile, stats, and reviews. Others see a private notice."
      checked={isPrivate}
      onChange={(next) => mutation.mutate(next)}
      disabled={mutation.isPending}
    />
  );
}

/* ---------------------------------- Page ----------------------------------- */

export default function SettingsPage() {
  return (
    <div className="mx-auto max-w-2xl px-6 pb-16">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="pt-8"
      >
        <p className="eyebrow mb-3">Account</p>
        <h1 className="font-display text-4xl font-extrabold tracking-tightest text-white sm:text-5xl">Settings</h1>
      </motion.div>

      <div className="mt-10 space-y-6">
        <Section title="Subscription" description="Your plan and billing.">
          <SubscriptionSection />
        </Section>

        <Section title="Account">
          <div className="space-y-8">
            <ChangePasswordForm />
            <div className="border-t border-white/5 pt-6">
              <DeactivateAccount />
            </div>
          </div>
        </Section>

        <Section title="Notifications" description="Choose what we notify you about.">
          <NotificationsSection />
        </Section>

        <Section title="Privacy">
          <PrivacySection />
        </Section>
      </div>
    </div>
  );
}
