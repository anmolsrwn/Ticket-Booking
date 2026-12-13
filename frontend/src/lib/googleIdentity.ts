/** Google Identity Services, the script behind the "Sign in with Google" button. */
export const GOOGLE_SCRIPT_SRC = 'https://accounts.google.com/gsi/client';

export interface GoogleIdConfig {
  client_id: string;
  /** Called with the signed ID token (a JWT) once the person picks their account. */
  callback(response: { credential: string }): void;
}

export interface GoogleAccountsId {
  initialize(config: GoogleIdConfig): void;
  renderButton(parent: HTMLElement, options: Record<string, unknown>): void;
}

declare global {
  interface Window {
    google?: { accounts: { id: GoogleAccountsId } };
  }
}

const LOAD_FAILED = 'Could not load Sign in with Google. Check your connection and try again.';

/** Loads Google's script (once per page) and resolves with its accounts.id API. */
export function loadGoogleIdentity(): Promise<GoogleAccountsId> {
  if (window.google) return Promise.resolve(window.google.accounts.id);

  return new Promise((resolve, reject) => {
    let script = document.querySelector<HTMLScriptElement>(`script[src="${GOOGLE_SCRIPT_SRC}"]`);
    if (!script) {
      script = document.createElement('script');
      script.src = GOOGLE_SCRIPT_SRC;
      script.async = true;
      document.head.appendChild(script);
    }
    const loading = script;
    loading.addEventListener('load', () => (window.google ? resolve(window.google.accounts.id) : reject(new Error(LOAD_FAILED))), {
      once: true,
    });
    loading.addEventListener(
      'error',
      () => {
        // Remove it so the next visit to the page tries again.
        loading.remove();
        reject(new Error(LOAD_FAILED));
      },
      { once: true },
    );
  });
}
