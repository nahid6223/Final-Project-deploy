import { useState, type FormEvent } from 'react';
import { TextField, CodeInput, ShinyButton } from '@/components/ui';
import { useAuth, authErrorMessage } from '@/hooks/useAuth';
import { isEmail } from '@/utils/validation';
import FormMessage from './FormMessage';
import type { FlowProps } from './authModes';

export default function ConfirmEmailForm({ goTo, email = '' }: FlowProps) {
  const { confirmEmail } = useAuth();
  const [mail, setMail] = useState(email);
  const [code, setCode] = useState('');
  const [err, setErr] = useState<string>();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!isEmail(mail)) return setErr('Enter a valid email.');
    if (code.length < 6) return setErr('Enter the 6-digit code from your email.');
    setErr(undefined);
    confirmEmail.mutate({ email: mail.trim(), code }, { onSuccess: () => goTo('login', mail.trim()) });
  };

  return (
    <form onSubmit={submit} className="space-y-5">
      {confirmEmail.isError && <FormMessage>{authErrorMessage(confirmEmail.error)}</FormMessage>}
      {err && <FormMessage>{err}</FormMessage>}

      <TextField label="Email" name="email" type="email" value={mail} onChange={(e) => setMail(e.target.value)} />

      <div>
        <label className="mb-1.5 block text-[13px] font-medium text-white/70">Verification code</label>
        <CodeInput value={code} onChange={setCode} error={!!err && code.length < 6} />
      </div>

      <ShinyButton type="submit" fullWidth size="lg" disabled={confirmEmail.isPending}>
        {confirmEmail.isPending ? 'Verifying…' : 'Confirm Email'}
      </ShinyButton>

      <p className="text-center text-xs text-white/40">
        Back to{' '}
        <button type="button" onClick={() => goTo('login', mail)} className="text-reel-red-soft hover:underline">
          Sign in
        </button>
      </p>
    </form>
  );
}
