import { useState, type FormEvent } from 'react';
import { TextField, CodeInput, ShinyButton } from '@/components/ui';
import { useAuth, authErrorMessage } from '@/hooks/useAuth';
import { isEmail, validatePassword } from '@/utils/validation';
import FormMessage from './FormMessage';
import type { FlowProps } from './authModes';

export default function ResetPasswordForm({ goTo, email = '' }: FlowProps) {
  const { resetPassword } = useAuth();
  const [mail, setMail] = useState(email);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const next: Record<string, string | undefined> = {
      email: isEmail(mail) ? undefined : 'Enter a valid email.',
      code: code.length < 6 ? 'Enter the 6-digit code.' : undefined,
      password: validatePassword(password),
      confirm: confirm !== password ? 'Passwords do not match.' : undefined,
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    resetPassword.mutate(
      { email: mail.trim(), code, newPassword: password },
      { onSuccess: () => goTo('login', mail.trim()) },
    );
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      {resetPassword.isError && <FormMessage>{authErrorMessage(resetPassword.error)}</FormMessage>}

      <TextField label="Email" name="email" type="email" value={mail}
        onChange={(e) => setMail(e.target.value)} error={errors.email} />

      <div>
        <label className="mb-1.5 block text-[13px] font-medium text-white/70">Reset code</label>
        <CodeInput value={code} onChange={setCode} error={!!errors.code} />
        {errors.code && <p className="mt-1.5 text-xs text-reel-red-soft">{errors.code}</p>}
      </div>

      <TextField label="New password" name="newPassword" type="password" autoComplete="new-password"
        placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} error={errors.password} />
      <TextField label="Confirm new password" name="confirmPassword" type="password" autoComplete="new-password"
        placeholder="••••••••" value={confirm} onChange={(e) => setConfirm(e.target.value)} error={errors.confirm} />

      <ShinyButton type="submit" fullWidth size="lg" disabled={resetPassword.isPending}>
        {resetPassword.isPending ? 'Resetting…' : 'Reset Password'}
      </ShinyButton>
    </form>
  );
}
