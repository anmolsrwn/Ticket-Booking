import { useState } from 'react';
import { Link } from 'react-router-dom';
import { errorMessage } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { FormField } from '../components/FormField';
import { AuthForm } from './AuthForm';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MIN_PASSWORD_LENGTH = 8;

export function RegisterPage() {
  const { register } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ name?: string; email?: string; password?: string }>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    const found = {
      name: name.trim() ? undefined : 'Enter your name',
      email: EMAIL_PATTERN.test(email.trim()) ? undefined : 'Enter a valid email',
      password: password.length >= MIN_PASSWORD_LENGTH ? undefined : `Use at least ${MIN_PASSWORD_LENGTH} characters`,
    };
    setErrors(found);
    if (found.name || found.email || found.password) return;

    setBusy(true);
    setError(null);
    try {
      await register(name.trim(), email.trim(), password);
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }

  return (
    <AuthForm
      title="Create your account"
      submitLabel="Create account"
      busy={busy}
      error={error}
      onSubmit={submit}
      onGoogleError={setError}
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="text-indigo-600 underline">
            Log in instead
          </Link>
        </>
      }
    >
      <FormField label="Name" autoComplete="name" value={name} error={errors.name} onChange={(e) => setName(e.target.value)} />
      <FormField label="Email" type="email" autoComplete="email" value={email} error={errors.email} onChange={(e) => setEmail(e.target.value)} />
      <FormField
        label="Password"
        type="password"
        autoComplete="new-password"
        value={password}
        error={errors.password}
        onChange={(e) => setPassword(e.target.value)}
      />
    </AuthForm>
  );
}
