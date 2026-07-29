export type AuthMode = 'login' | 'register' | 'confirm' | 'forgot' | 'reset';

export interface FlowProps {
  /** Navigate to another auth panel, optionally carrying an email forward. */
  goTo: (mode: AuthMode, email?: string) => void;
  /** Email carried in from a previous step (e.g. register → confirm). */
  email?: string;
  /** Called when a login succeeds and a session is established. */
  onAuthenticated?: () => void;
}
