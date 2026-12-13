import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import * as authApi from '../api/auth';
import { ApiError, apiRequest, type AuthedRequest, type RequestOptions } from '../api/client';
import type { Session, User } from '../api/types';
import { loadSession, saveSession } from './session';

interface AuthValue {
  user: User | null;
  login(email: string, password: string): Promise<void>;
  register(name: string, email: string, password: string): Promise<void>;
  /** Logs in with the ID token from Google's button. */
  loginWithGoogle(credential: string): Promise<void>;
  logout(): void;
  /** Calls a protected route with the session token. Logs out if the server rejects the token. */
  request: AuthedRequest;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(loadSession);

  const update = useCallback((next: Session | null) => {
    saveSession(next);
    setSession(next);
  }, []);

  const logout = useCallback(() => update(null), [update]);
  const token = session?.token ?? null;

  const request = useCallback(
    async <T,>(path: string, options: Omit<RequestOptions, 'token'> = {}) => {
      try {
        return await apiRequest<T>(path, { ...options, token });
      } catch (error) {
        if (error instanceof ApiError && error.code === 'UNAUTHENTICATED') logout();
        throw error;
      }
    },
    [token, logout],
  );

  const value = useMemo<AuthValue>(
    () => ({
      user: session?.user ?? null,
      login: async (email, password) => update(await authApi.login(email, password)),
      register: async (name, email, password) => update(await authApi.register(name, email, password)),
      loginWithGoogle: async (credential) => update(await authApi.googleSignIn(credential)),
      logout,
      request,
    }),
    [session, update, logout, request],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}
