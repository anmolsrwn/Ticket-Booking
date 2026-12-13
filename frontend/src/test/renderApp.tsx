import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from '../App';
import { SESSION_KEY } from '../auth/session';
import type { User } from '../api/types';
import { makeUser } from './fixtures';

export const TOKEN = 'test-token';

/** Renders the whole app at a path, as the router would. */
export function renderApp(path = '/') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

/** Stores a session as a previous login would have, before the app renders. */
export function signIn(user: User = makeUser(), token = TOKEN) {
  localStorage.setItem(SESSION_KEY, JSON.stringify({ user, token }));
  return user;
}
