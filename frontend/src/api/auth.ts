import { apiRequest } from './client';
import type { Session } from './types';

export function login(email: string, password: string) {
  return apiRequest<Session>('/api/auth/login', { method: 'POST', body: { email, password } });
}

/** Exchanges a Google ID token for our own session. */
export function googleSignIn(credential: string) {
  return apiRequest<Session>('/api/auth/google', { method: 'POST', body: { credential } });
}

export function register(name: string, email: string, password: string) {
  return apiRequest<Session>('/api/auth/register', { method: 'POST', body: { name, email, password } });
}
