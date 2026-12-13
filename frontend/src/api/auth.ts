import { apiRequest } from './client';
import type { Session } from './types';

export function login(email: string, password: string) {
  return apiRequest<Session>('/api/auth/login', { method: 'POST', body: { email, password } });
}

export function register(name: string, email: string, password: string) {
  return apiRequest<Session>('/api/auth/register', { method: 'POST', body: { name, email, password } });
}
