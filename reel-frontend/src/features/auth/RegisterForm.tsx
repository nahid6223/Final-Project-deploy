import { useState, type FormEvent } from 'react';
import { TextField, ShinyButton } from '@/components/ui';
import { useAuth, authErrorMessage } from '@/hooks/useAuth';
import { required, isEmail, validatePassword } from '@/utils/validation';
import FormMessage from './FormMessage';
import type { FlowProps } from './authModes';

export default function RegisterForm({ goTo }: FlowProps) {
  const { register } = useAuth();
  const [form, setForm] = useState({ username: '', email: '', password: '', confirm: '' });
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const next: Record<string, string | undefined> = {
      username: required(form.username),
      email: !form.email ? 'Email is required.' : !isEmail(form.email) ? 'Enter a valid email.' : undefined,
      password: validatePassword(form.password),
      confirm: form.confirm !== form.password ? 'Passwords do not match.' : undefined,
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;

    register.mutate(
      { username: form.username.trim(), email: form.email.trim(), password: form.password },
      { onSuccess: () => goTo('confirm', form.email.trim()) },
    );
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      {register.isError && <FormMessage>{authErrorMessage(register.error)}</FormMessage>}

      <TextField label="Username" name="username" autoComplete="username" placeholder="cinephile"
        value={form.username} onChange={set('username')} error={errors.username} />
      <TextField label="Email" name="email" type="email" autoComplete="email" placeholder="you@reel.app"
        value={form.email} onChange={set('email')} error={errors.email} />
      <TextField label="Password" name="password" type="password" autoComplete="new-password" placeholder="••••••••"
        value={form.password} onChange={set('password')} error={errors.password}
        hint={!errors.password ? 'At least 6 chars with upper, lower & a number.' : undefined} />
      <TextField label="Confirm password" name="confirm" type="password" autoComplete="new-password" placeholder="••••••••"
        value={form.confirm} onChange={set('confirm')} error={errors.confirm} />

      <ShinyButton type="submit" fullWidth size="lg" disabled={register.isPending}>
        {register.isPending ? 'Creating account…' : 'Create Account'}
      </ShinyButton>
    </form>
  );
}
