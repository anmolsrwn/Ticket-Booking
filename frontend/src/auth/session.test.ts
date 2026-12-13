import { renderHook } from '@testing-library/react';
import { useAuth } from './AuthContext';
import { loadSession, saveSession, SESSION_KEY } from './session';

const session = { token: 't', user: { id: 'u1', name: 'Asha', email: 'a@example.com', role: 'user' as const } };

describe('session storage', () => {
  it('round-trips a saved session', () => {
    saveSession(session);
    expect(loadSession()).toEqual(session);
  });

  it('clears the session when saving null', () => {
    saveSession(session);
    saveSession(null);
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
  });

  it.each([
    ['nothing stored', null],
    ['invalid JSON', '{not json'],
    ['no token', JSON.stringify({ user: session.user })],
    ['a non-string token', JSON.stringify({ token: 42, user: session.user })],
    ['no user', JSON.stringify({ token: 't' })],
    ['a bare value', JSON.stringify(null)],
  ])('ignores %s', (_label, raw) => {
    if (raw !== null) localStorage.setItem(SESSION_KEY, raw);
    expect(loadSession()).toBeNull();
  });
});

describe('useAuth', () => {
  it('explains the mistake when used outside AuthProvider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => renderHook(() => useAuth())).toThrow('useAuth must be used inside AuthProvider');
  });
});
