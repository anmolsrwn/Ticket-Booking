import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { server } from '../test/server';
import { renderApp, TOKEN } from '../test/renderApp';
import { apiError, makeUser } from '../test/fixtures';
import { GOOGLE_SCRIPT_SRC, type GoogleIdConfig } from '../lib/googleIdentity';
import { SESSION_KEY } from './session';

const user = makeUser({ name: 'Ravi', email: 'ravi@gmail.com' });
const CLIENT_ID = 'test-client-id.apps.googleusercontent.com';

/**
 * Stands in for Google's script: renderButton draws a plain button that,
 * when clicked, hands back an ID token the way Google's popup would.
 */
function fakeGoogle() {
  let options: GoogleIdConfig | undefined;
  const id = {
    initialize: vi.fn((config: GoogleIdConfig) => {
      options = config;
    }),
    renderButton: vi.fn((parent: HTMLElement) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = 'Continue with Google';
      button.onclick = () => options!.callback({ credential: 'google-id-token' });
      parent.replaceChildren(button);
    }),
  };
  return { id, install: () => (window.google = { accounts: { id } }) };
}

function googleScript() {
  return document.querySelector<HTMLScriptElement>(`script[src="${GOOGLE_SCRIPT_SRC}"]`);
}

function mockEvents() {
  server.use(http.get('/api/events', () => HttpResponse.json({ events: [] })));
}

beforeEach(() => vi.stubEnv('VITE_GOOGLE_CLIENT_ID', CLIENT_ID));
afterEach(() => {
  vi.unstubAllEnvs();
  delete window.google;
  googleScript()?.remove();
});

describe('Sign in with Google', () => {
  it('offers Google on the login page, set up with our client ID', async () => {
    const google = fakeGoogle();
    google.install();
    renderApp('/login');

    expect(await screen.findByRole('button', { name: /continue with google/i })).toBeInTheDocument();
    expect(google.id.initialize).toHaveBeenCalledWith(expect.objectContaining({ client_id: CLIENT_ID }));
  });

  it('offers Google on the register page too', async () => {
    fakeGoogle().install();
    renderApp('/register');

    expect(await screen.findByRole('button', { name: /continue with google/i })).toBeInTheDocument();
  });

  it('sends the Google token to the server, keeps the session and shows events', async () => {
    let body: unknown;
    server.use(
      http.post('/api/auth/google', async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ user, token: TOKEN });
      }),
    );
    mockEvents();
    fakeGoogle().install();
    renderApp('/login');

    await userEvent.click(await screen.findByRole('button', { name: /continue with google/i }));

    expect(await screen.findByRole('heading', { level: 1, name: /upcoming events/i })).toBeInTheDocument();
    expect(body).toEqual({ credential: 'google-id-token' });
    expect(screen.getByRole('banner')).toHaveTextContent('Ravi');
    expect(JSON.parse(localStorage.getItem(SESSION_KEY)!)).toEqual({ user, token: TOKEN });
  });

  it('shows the server message when Google sign-in is refused', async () => {
    server.use(
      http.post('/api/auth/google', () =>
        HttpResponse.json(apiError('INVALID_GOOGLE_TOKEN', 'Google sign-in failed. Please try again.'), { status: 401 }),
      ),
    );
    fakeGoogle().install();
    renderApp('/register');

    await userEvent.click(await screen.findByRole('button', { name: /continue with google/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Google sign-in failed. Please try again.');
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
  });

  it('hides the option when no Google client ID is configured', () => {
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', '');
    renderApp('/login');

    expect(screen.queryByText(/^or$/i)).not.toBeInTheDocument();
    expect(googleScript()).toBeNull();
  });

  it("loads Google's script once and draws the button when it arrives", async () => {
    const google = fakeGoogle();
    renderApp('/login');

    const script = googleScript()!;
    expect(script).not.toBeNull();
    expect(script.async).toBe(true);
    google.install();
    act(() => script.dispatchEvent(new Event('load')));

    expect(await screen.findByRole('button', { name: /continue with google/i })).toBeInTheDocument();
  });

  it('adds the script only once when moving between login and register while it loads', async () => {
    const google = fakeGoogle();
    renderApp('/login');
    await userEvent.click(screen.getByRole('link', { name: /create an account/i }));

    expect(document.querySelectorAll(`script[src="${GOOGLE_SCRIPT_SRC}"]`)).toHaveLength(1);
    google.install();
    act(() => googleScript()!.dispatchEvent(new Event('load')));
    expect(await screen.findByRole('button', { name: /continue with google/i })).toBeInTheDocument();
  });

  it("explains when Google's script cannot be loaded", async () => {
    renderApp('/login');

    act(() => googleScript()!.dispatchEvent(new Event('error')));

    expect(await screen.findByRole('alert')).toHaveTextContent(/could not load sign in with google/i);
    expect(googleScript()).toBeNull();
  });

  it('explains when the script loads but Google is still missing', async () => {
    renderApp('/login');

    act(() => googleScript()!.dispatchEvent(new Event('load')));

    expect(await screen.findByRole('alert')).toHaveTextContent(/could not load sign in with google/i);
  });

  it('does not draw the button after leaving the page', async () => {
    const google = fakeGoogle();
    const { unmount } = renderApp('/login');
    const script = googleScript()!;
    unmount();

    google.install();
    act(() => script.dispatchEvent(new Event('load')));

    await waitFor(() => expect(google.id.initialize).not.toHaveBeenCalled());
    expect(google.id.renderButton).not.toHaveBeenCalled();
  });
});
