import { useEffect, useRef } from 'react';
import { errorMessage } from '../api/client';
import { loadGoogleIdentity } from '../lib/googleIdentity';
import { useAuth } from './AuthContext';

/**
 * The "Continue with Google" button. Google hands us an ID token, which the
 * server verifies before logging the person in. Hidden when no client ID is set.
 */
export function GoogleSignIn({ onError }: { onError(message: string): void }) {
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
  const { loginWithGoogle } = useAuth();
  const container = useRef<HTMLDivElement>(null);
  // Google keeps the callback from the first render, so read the latest values through refs.
  const latest = useRef({ loginWithGoogle, onError });
  latest.current = { loginWithGoogle, onError };

  useEffect(() => {
    if (!clientId) return;
    let active = true;
    loadGoogleIdentity()
      .then((google) => {
        if (!active) return;
        google.initialize({
          client_id: clientId,
          callback: ({ credential }) => {
            latest.current.loginWithGoogle(credential).catch((e) => latest.current.onError(errorMessage(e)));
          },
        });
        google.renderButton(container.current!, { theme: 'outline', size: 'large', text: 'continue_with', width: 320 });
      })
      .catch((e: Error) => active && latest.current.onError(e.message));
    return () => {
      active = false;
    };
  }, [clientId]);

  if (!clientId) return null;
  return (
    <div className="mt-4 space-y-4">
      <div className="flex items-center gap-3 text-sm text-slate-500">
        <span className="h-px flex-1 bg-slate-200" />
        or
        <span className="h-px flex-1 bg-slate-200" />
      </div>
      <div ref={container} className="flex min-h-10 justify-center" />
    </div>
  );
}
