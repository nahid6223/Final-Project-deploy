import { useLocation, useNavigate } from 'react-router-dom';
import AuthLayout from '@/layouts/AuthLayout';
import LoginForm from '@/features/auth/LoginForm';
import RegisterForm from '@/features/auth/RegisterForm';
import ConfirmEmailForm from '@/features/auth/ConfirmEmailForm';
import ForgotPasswordForm from '@/features/auth/ForgotPasswordForm';
import ResetPasswordForm from '@/features/auth/ResetPasswordForm';
import type { AuthMode } from '@/features/auth/authModes';
import { paths } from '@/routes/paths';

const META: Record<AuthMode, { title: string; subtitle: string }> = {
  login: { title: 'Welcome back', subtitle: 'Sign in to continue your reel.' },
  register: { title: 'Create your account', subtitle: 'Join REEL — films, duels & more.' },
  confirm: { title: 'Verify your email', subtitle: 'Enter the 6-digit code we emailed you.' },
  forgot: { title: 'Reset your password', subtitle: 'We’ll email you a reset code.' },
  reset: { title: 'Set a new password', subtitle: 'Enter your code and a new password.' },
};

const ROUTE: Record<AuthMode, string> = {
  login: paths.login,
  register: paths.register,
  confirm: paths.confirmEmail,
  forgot: paths.forgotPassword,
  reset: paths.resetPassword,
};

interface LocationState {
  email?: string;
  from?: string;
}

/** Renders one auth flow as a real route; `goTo` navigates between routes and
 *  carries email/`from` via router location state. */
export default function AuthPage({ mode }: { mode: AuthMode }) {
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state as LocationState | null) ?? {};

  const goTo = (next: AuthMode, email?: string) =>
    navigate(ROUTE[next], { state: { email: email ?? state.email, from: state.from } });

  const onAuthenticated = () => navigate(state.from ?? paths.home, { replace: true });

  const flow = { goTo, email: state.email, onAuthenticated };
  const meta = META[mode];

  const footer =
    mode === 'login' ? (
      <>
        New to REEL?{' '}
        <button onClick={() => goTo('register')} className="font-medium text-reel-red-soft hover:underline">
          Create an account
        </button>
      </>
    ) : mode === 'register' ? (
      <>
        Already have an account?{' '}
        <button onClick={() => goTo('login')} className="font-medium text-reel-red-soft hover:underline">
          Sign in
        </button>
      </>
    ) : null;

  return (
    <AuthLayout title={meta.title} subtitle={meta.subtitle} footer={footer}>
      {mode === 'login' && <LoginForm {...flow} />}
      {mode === 'register' && <RegisterForm {...flow} />}
      {mode === 'confirm' && <ConfirmEmailForm {...flow} />}
      {mode === 'forgot' && <ForgotPasswordForm {...flow} />}
      {mode === 'reset' && <ResetPasswordForm {...flow} />}
    </AuthLayout>
  );
}
