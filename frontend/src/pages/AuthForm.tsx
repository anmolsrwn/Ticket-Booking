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
    <section className="mx-auto max-w-sm rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <h1 className="mb-6 text-2xl font-bold">{title}</h1>
      <form noValidate onSubmit={handleSubmit} className="space-y-4">
        {error && <Alert>{error}</Alert>}
        {children}
        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-md bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          {busy ? 'Please wait…' : submitLabel}
        </button>
      </form>
      <GoogleSignIn onError={onGoogleError} />
      <p className="mt-4 text-center text-sm text-slate-600">{footer}</p>
    </section>
  );
}
