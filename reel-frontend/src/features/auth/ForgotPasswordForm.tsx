import { useState, type FormEvent } from 'react';
import { TextField, ShinyButton } from '@/components/ui';
import { useAuth, authErrorMessage } from '@/hooks/useAuth';
import { isEmail } from '@/utils/validation';
import FormMessage from './FormMessage';
import type { FlowProps } from './authModes';

export default function ForgotPasswordForm({ goTo, email = '' }: FlowProps) {
  const { forgotPassword } = useAuth();
  const [mail, setMail] = useState(email);
  const [err, setErr] = useState<string>();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!isEmail(mail)) return setErr('Enter a valid email.');
    setErr(undefined);
    forgotPassword.mutate({ email: mail.trim() }, { onSuccess: () => goTo('reset', mail.trim()) });
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      {forgotPassword.isError && <FormMessage>{authErrorMessage(forgotPassword.error)}</FormMessage>}
      {err && <FormMessage>{err}</FormMessage>}

      <TextField label="Email" name="email" type="email" placeholder="you@reel.app"
        value={mail} onChange={(e) => setMail(e.target.value)} />

      <ShinyButton type="submit" fullWidth size="lg" disabled={forgotPassword.isPending}>
        {forgotPassword.isPending ? 'Sending code…' : 'Send Reset Code'}
      </ShinyButton>

      <p className="text-center text-xs text-white/40">
        Remembered it?{' '}
        <button type="button" onClick={() => goTo('login', mail)} className="text-reel-red-soft hover:underline">
          Sign in
        </button>
      </p>
    </form>
  );
}
