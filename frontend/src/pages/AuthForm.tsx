import type { FormEvent, ReactNode } from 'react';
import { GoogleSignIn } from '../auth/GoogleSignIn';
import { Alert } from '../components/Alert';

interface AuthFormProps {
  title: string;
  submitLabel: string;
  busy: boolean;
  error: string | null;
  onSubmit(): void;
  /** Shows a Google sign-in failure in the form's alert. */
  onGoogleError(message: string): void;
  footer: ReactNode;
  children: ReactNode;
}

/** Card layout shared by the login and register pages. */
export function AuthForm({ title, submitLabel, busy, error, onSubmit, onGoogleError, footer, children }: AuthFormProps) {
  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    onSubmit();
  }
  return (
    <section className="surface mx-auto mt-4 max-w-md overflow-hidden rounded-3xl sm:mt-10">
      <div className="p-8 sm:p-10">
        <h1 className="mb-8 text-4xl font-semibold">{title}</h1>
        <form noValidate onSubmit={handleSubmit} className="space-y-4">
          {error && <Alert>{error}</Alert>}
          {children}
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-lg bg-white px-4 py-2 font-medium text-black hover:bg-white/85 disabled:opacity-60"
          >
            {busy ? 'Please wait…' : submitLabel}
          </button>
        </form>
        <GoogleSignIn onError={onGoogleError} />
        <p className="mt-4 text-center text-sm text-neutral-400">{footer}</p>
      </div>
    </section>
  );
}
