/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** OAuth client ID for Sign in with Google. Leave unset to hide the button. */
  readonly VITE_GOOGLE_CLIENT_ID?: string;
}
