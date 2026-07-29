import { useState, type FormEvent } from 'react';
import { TextField, ShinyButton } from '@/components/ui';
import { useAuth, authErrorMessage } from '@/hooks/useAuth';
import { required, isEmail } from '@/utils/validation';
import FormMessage from './FormMessage';
import type { FlowProps } from './authModes';

export default function LoginForm({ goTo, email = '', onAuthenticated }: FlowProps) {
  const { login } = useAuth();
  const [usernameOrEmail, setId] = useState(email);
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ id?: string; pw?: string }>({});

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const next = { id: required(usernameOrEmail), pw: required(password) };
    setErrors(next);
    if (next.id || next.pw) return;
    login.mutate(
      { usernameOrEmail: usernameOrEmail.trim(), password },
      { onSuccess: () => onAuthenticated?.() },
    );
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      {login.isError && <FormMessage>{authErrorMessage(login.error)}</FormMessage>}

      <TextField
        label="Username or email"
        name="usernameOrEmail"
        autoComplete="username"
        placeholder="you@reel.app"
        value={usernameOrEmail}
        onChange={(e) => setId(e.target.value)}
        error={errors.id}
      />
      <TextField
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
        placeholder="••••••••"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        error={errors.pw}
      />

      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => goTo('forgot', isEmail(usernameOrEmail) ? usernameOrEmail : undefined)}
          className="text-xs text-white/50 transition-colors hover:text-reel-red-soft"
        >
          Forgot password?
        </button>
      </div>

      <ShinyButton type="submit" fullWidth size="lg" disabled={login.isPending}>
        {login.isPending ? 'Signing in…' : 'Sign In'}
      </ShinyButton>

      <p className="pt-1 text-center text-xs text-white/40">
        Haven’t confirmed your email?{' '}
        <button
          type="button"
          onClick={() => goTo('confirm', isEmail(usernameOrEmail) ? usernameOrEmail : undefined)}
          className="text-reel-red-soft hover:underline"
        >
          Enter your code
        </button>
      </p>
    </form>
  );
}
