import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { server } from '../test/server';
import { renderApp, signIn, TOKEN } from '../test/renderApp';
import { apiError, makeUser } from '../test/fixtures';
import { SESSION_KEY } from './session';

const user = makeUser();

/** Mocks the events list and records the Authorization header it was called with. */
function mockEvents() {
  const seen: { auth: string | null } = { auth: null };
  server.use(
    http.get('/api/events', ({ request }) => {
      seen.auth = request.headers.get('Authorization');
      return HttpResponse.json({ events: [] });
    }),
  );
  return seen;
}

describe('login', () => {
  it('sends a visitor to the login page', () => {
    renderApp('/');
    expect(screen.getByRole('heading', { level: 1, name: /log in/i })).toBeInTheDocument();
  });

  it('logs in, keeps the session and shows upcoming events', async () => {
    let body: unknown;
    server.use(
      http.post('/api/auth/login', async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ user, token: TOKEN });
      }),
    );
    const seen = mockEvents();
    renderApp('/login');

    await userEvent.type(screen.getByLabelText(/email/i), 'asha@example.com');
    await userEvent.type(screen.getByLabelText(/password/i), 'secret123');
    await userEvent.click(screen.getByRole('button', { name: /log in/i }));

    expect(await screen.findByRole('heading', { level: 1, name: /upcoming events/i })).toBeInTheDocument();
    expect(body).toEqual({ email: 'asha@example.com', password: 'secret123' });
    expect(screen.getByRole('banner')).toHaveTextContent('Asha');
    expect(JSON.parse(localStorage.getItem(SESSION_KEY)!)).toEqual({ user, token: TOKEN });
    await userEvent.click(screen.getByRole('link', { name: /browse all events/i }));
    await waitFor(() => expect(seen.auth).toBe(`Bearer ${TOKEN}`));
  });

  it('shows the server message when the credentials are wrong', async () => {
    server.use(
      http.post('/api/auth/login', () =>
        HttpResponse.json(apiError('INVALID_CREDENTIALS', 'Invalid email or password'), { status: 401 }),
      ),
    );
    renderApp('/login');

    await userEvent.type(screen.getByLabelText(/email/i), 'asha@example.com');
    await userEvent.type(screen.getByLabelText(/password/i), 'wrong-pass');
    await userEvent.click(screen.getByRole('button', { name: /log in/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
  });

  it('asks for email and password before calling the API', async () => {
    renderApp('/login');
    await userEvent.click(screen.getByRole('button', { name: /log in/i }));

    expect(screen.getByText(/enter your email/i)).toBeInTheDocument();
    expect(screen.getByText(/enter your password/i)).toBeInTheDocument();
  });

  it('shows a friendly message when the server cannot be reached', async () => {
    server.use(http.post('/api/auth/login', () => HttpResponse.error()));
    renderApp('/login');

    await userEvent.type(screen.getByLabelText(/email/i), 'asha@example.com');
    await userEvent.type(screen.getByLabelText(/password/i), 'secret123');
    await userEvent.click(screen.getByRole('button', { name: /log in/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/could not reach the server/i);
  });

  it('remembers a stored session', async () => {
    signIn(user);
    mockEvents();
    renderApp('/');
    expect(await screen.findByRole('heading', { level: 1, name: /upcoming events/i })).toBeInTheDocument();
  });

  it('lands on the front page after logging in, even if a different page was open before', async () => {
    server.use(http.post('/api/auth/login', () => HttpResponse.json({ token: TOKEN, user: makeUser() })));
    renderApp('/bookings');
    await screen.findByRole('heading', { name: /log in/i });

    await userEvent.type(screen.getByLabelText(/email/i), 'asha@example.com');
    await userEvent.type(screen.getByLabelText(/password/i), 'secret-pass');
    await userEvent.click(screen.getByRole('button', { name: /log in/i }));

    expect(await screen.findByRole('heading', { level: 1, name: /upcoming events/i })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: /browse by type/i })).toBeInTheDocument();
  });

  it('sends a logged in user from the login page to events', async () => {
    signIn(user);
    mockEvents();
    renderApp('/login');
    expect(await screen.findByRole('heading', { level: 1, name: /upcoming events/i })).toBeInTheDocument();
  });

  it('logs out and forgets the session', async () => {
    signIn(user);
    mockEvents();
    renderApp('/');

    await userEvent.click(await screen.findByRole('button', { name: /log out/i }));

    expect(screen.getByRole('heading', { level: 1, name: /log in/i })).toBeInTheDocument();
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
  });

  it('logs out when the server rejects the stored token', async () => {
    signIn(user);
    server.use(
      http.get('/api/events', () =>
        HttpResponse.json(apiError('UNAUTHENTICATED', 'Token expired'), { status: 401 }),
      ),
    );
    renderApp('/events');

    expect(await screen.findByRole('heading', { level: 1, name: /log in/i })).toBeInTheDocument();
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
  });

  it('ignores a corrupt stored session', () => {
    localStorage.setItem(SESSION_KEY, '{not json');
    renderApp('/');
    expect(screen.getByRole('heading', { level: 1, name: /log in/i })).toBeInTheDocument();
  });
});

describe('register', () => {
  async function fillRegister(name: string, email: string, password: string) {
    if (name) await userEvent.type(screen.getByLabelText(/name/i), name);
    if (email) await userEvent.type(screen.getByLabelText(/email/i), email);
    if (password) await userEvent.type(screen.getByLabelText(/password/i), password);
    await userEvent.click(screen.getByRole('button', { name: /create account/i }));
  }

  it('links between the login and register pages', async () => {
    renderApp('/login');
    await userEvent.click(screen.getByRole('link', { name: /create an account/i }));
    expect(screen.getByRole('heading', { level: 1, name: /create your account/i })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('link', { name: /log in instead/i }));
    expect(screen.getByRole('heading', { level: 1, name: /log in/i })).toBeInTheDocument();
  });

  it('creates an account and logs straight in', async () => {
    let body: unknown;
    server.use(
      http.post('/api/auth/register', async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ user, token: TOKEN }, { status: 201 });
      }),
    );
    mockEvents();
    renderApp('/register');

    await fillRegister('Asha', 'asha@example.com', 'secret123');

    expect(await screen.findByRole('heading', { level: 1, name: /upcoming events/i })).toBeInTheDocument();
    expect(body).toEqual({ name: 'Asha', email: 'asha@example.com', password: 'secret123' });
    expect(screen.getByRole('banner')).toHaveTextContent('Asha');
  });

  it('checks name, email and password length before calling the API', async () => {
    renderApp('/register');
    await fillRegister('', 'not-an-email', 'short');

    expect(screen.getByText(/enter your name/i)).toBeInTheDocument();
    expect(screen.getByText(/enter a valid email/i)).toBeInTheDocument();
    expect(screen.getByText(/at least 8 characters/i)).toBeInTheDocument();
  });

  it('shows the server message when the email is taken', async () => {
    server.use(
      http.post('/api/auth/register', () =>
        HttpResponse.json(apiError('EMAIL_TAKEN', 'Email is already registered'), { status: 409 }),
      ),
    );
    renderApp('/register');
    await fillRegister('Asha', 'asha@example.com', 'secret123');

    expect(await screen.findByRole('alert')).toHaveTextContent('Email is already registered');
  });
});
