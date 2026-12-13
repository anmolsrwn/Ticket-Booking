import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { server } from '../test/server';
import { renderApp, signIn, TOKEN } from '../test/renderApp';
import { apiError, makeEvent, makeUser } from '../test/fixtures';
import type { Event } from '../api/types';

const admin = makeUser({ id: 'u-admin', name: 'Ada', role: 'admin' });
const rock = makeEvent();
const summit = makeEvent({ id: 'e-2', code: 'DEV-2099', name: 'Dev Summit', venue: 'Expo Hall', category: 'conference' });

/** Serves the list from a variable so a test can change it after a write. */
function mockList(initial: Event[]) {
  const list = { events: initial };
  server.use(http.get('/api/events', () => HttpResponse.json({ events: list.events })));
  return list;
}

function card(name: string) {
  return screen.getByRole('article', { name });
}

async function openAdmin(events: Event[] = [rock, summit]) {
  const list = mockList(events);
  renderApp('/admin');
  await screen.findByRole('heading', { level: 1, name: /manage events/i });
  if (events.length) await screen.findByRole('article', { name: events[0].name });
  return list;
}

function field(dialog: HTMLElement, label: RegExp) {
  return within(dialog).getByLabelText(label);
}

async function fillEventForm(dialog: HTMLElement, values: Record<string, string>) {
  for (const [label, value] of Object.entries(values)) {
    const input = field(dialog, new RegExp(`^${label}`, 'i'));
    if (input.tagName === 'SELECT') await userEvent.selectOptions(input, value);
    else if (input.getAttribute('type') === 'datetime-local') fireEvent.change(input, { target: { value } });
    else {
      await userEvent.clear(input);
      if (value) await userEvent.type(input, value);
    }
  }
}

const validForm = {
  code: 'jazz-2099',
  name: 'Jazz Evening',
  venue: 'Blue Room',
  category: 'concert',
  'starts at': '2099-06-01T19:00',
  'ticket price': '25.50',
  seats: '120',
};

describe('admin access', () => {
  it('shows the Admin link only to admins', async () => {
    signIn(makeUser());
    mockList([]);
    renderApp('/events');
    await screen.findByText(/no upcoming events/i);
    expect(screen.queryByRole('link', { name: /admin/i })).not.toBeInTheDocument();
  });

  it('keeps regular users out of the admin page', () => {
    signIn(makeUser());
    renderApp('/admin');
    expect(screen.getByRole('heading', { level: 1, name: /admins only/i })).toBeInTheDocument();
  });

  it('opens from the header for an admin', async () => {
    signIn(admin);
    mockList([rock]);
    renderApp('/events');
    await screen.findByRole('article', { name: 'Rock Night' });
    await userEvent.click(screen.getByRole('link', { name: /admin/i }));
    expect(await screen.findByRole('heading', { level: 1, name: /manage events/i })).toBeInTheDocument();
  });
});

describe('managing events', () => {
  beforeEach(() => signIn(admin));

  it('lists events with code, price and seats and an action for each', async () => {
    await openAdmin();
    const first = card('Rock Night');
    expect(first).toHaveTextContent('ROCK-2099');
    expect(first).toHaveTextContent('$49.99');
    expect(first).toHaveTextContent('200 seats');
    for (const action of [/edit/i, /add seats/i, /delete/i]) {
      expect(within(first).getByRole('button', { name: action })).toBeInTheDocument();
    }
  });

  it('creates an event with the price in cents and the start time in UTC', async () => {
    const list = await openAdmin();
    let body: unknown;
    let auth: string | null = null;
    server.use(
      http.post('/api/events', async ({ request }) => {
        body = await request.json();
        auth = request.headers.get('Authorization');
        const created = makeEvent({ id: 'e-9', code: 'JAZZ-2099', name: 'Jazz Evening' });
        list.events = [...list.events, created];
        return HttpResponse.json({ event: created }, { status: 201 });
      }),
    );

    await userEvent.click(screen.getByRole('button', { name: /new event/i }));
    const dialog = screen.getByRole('dialog', { name: /new event/i });
    await fillEventForm(dialog, validForm);
    await userEvent.click(within(dialog).getByRole('button', { name: /create event/i }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(body).toEqual({
      code: 'JAZZ-2099',
      name: 'Jazz Evening',
      venue: 'Blue Room',
      category: 'concert',
      startsAt: '2099-06-01T19:00:00.000Z',
      ticketPriceCents: 2550,
      seatsAvailable: 120,
    });
    expect(auth).toBe(`Bearer ${TOKEN}`);
    expect(screen.getByRole('status')).toHaveTextContent(/created jazz evening/i);
    expect(await screen.findByRole('article', { name: 'Jazz Evening' })).toBeInTheDocument();
  });

  it('checks every field before sending', async () => {
    await openAdmin();
    await userEvent.click(screen.getByRole('button', { name: /new event/i }));
    const dialog = screen.getByRole('dialog', { name: /new event/i });

    await fillEventForm(dialog, { code: 'rock night!', 'starts at': '2001-01-01T10:00', 'ticket price': 'abc', seats: '1.5' });
    await userEvent.click(within(dialog).getByRole('button', { name: /create event/i }));

    expect(dialog).toHaveTextContent(/up to 20 letters, digits or dashes/i);
    expect(dialog).toHaveTextContent(/enter a name/i);
    expect(dialog).toHaveTextContent(/enter a venue/i);
    expect(dialog).toHaveTextContent(/must be in the future/i);
    expect(dialog).toHaveTextContent(/enter a price like 25 or 25\.50/i);
    expect(dialog).toHaveTextContent(/whole number of seats, 0 or more/i);
  });

  it('shows a taken code and server field errors', async () => {
    await openAdmin();
    server.use(
      http.post('/api/events', () => HttpResponse.json(apiError('EVENT_CODE_TAKEN', 'Event code is already in use'), { status: 409 }), {
        once: true,
      }),
      http.post('/api/events', () =>
        HttpResponse.json(
          {
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Invalid event',
              details: [{ field: 'startsAt', message: 'Start time must be in the future' }],
            },
          },
          { status: 400 },
        ),
      ),
    );
    await userEvent.click(screen.getByRole('button', { name: /new event/i }));
    const dialog = screen.getByRole('dialog', { name: /new event/i });
    await fillEventForm(dialog, validForm);

    await userEvent.click(within(dialog).getByRole('button', { name: /create event/i }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Event code is already in use');

    await userEvent.click(within(dialog).getByRole('button', { name: /create event/i }));
    await waitFor(() => expect(field(dialog, /^starts at/i)).toHaveAccessibleDescription('Start time must be in the future'));
  });

  it('edits an event with its current values filled in', async () => {
    const list = await openAdmin();
    let body: unknown;
    server.use(
      http.put('/api/events/:id', async ({ request, params }) => {
        expect(params.id).toBe('e-1');
        body = await request.json();
        const updated = { ...rock, ticketPriceCents: 5500 };
        list.events = [updated, summit];
        return HttpResponse.json({ event: updated });
      }),
    );

    await userEvent.click(within(card('Rock Night')).getByRole('button', { name: /edit/i }));
    const dialog = screen.getByRole('dialog', { name: /edit rock night/i });
    expect(field(dialog, /^code/i)).toHaveValue('ROCK-2099');
    expect(field(dialog, /^venue/i)).toHaveValue('City Arena');
    expect(field(dialog, /^category/i)).toHaveValue('concert');
    expect(field(dialog, /^starts at/i)).toHaveValue('2099-03-01T18:30');
    expect(field(dialog, /^ticket price/i)).toHaveValue('49.99');
    expect(field(dialog, /^seats/i)).toHaveValue('200');

    await fillEventForm(dialog, { 'ticket price': '55' });
    await userEvent.click(within(dialog).getByRole('button', { name: /save changes/i }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(body).toEqual({
      code: 'ROCK-2099',
      name: 'Rock Night',
      venue: 'City Arena',
      category: 'concert',
      startsAt: rock.startsAt,
      ticketPriceCents: 5500,
      seatsAvailable: 200,
    });
    await waitFor(() => expect(card('Rock Night')).toHaveTextContent('$55.00'));
  });

  it('deletes an event after confirming', async () => {
    const list = await openAdmin();
    let deleted = '';
    server.use(
      http.delete('/api/events/:id', ({ params }) => {
        deleted = String(params.id);
        list.events = [summit];
        return new HttpResponse(null, { status: 204 });
      }),
    );

    await userEvent.click(within(card('Rock Night')).getByRole('button', { name: /delete/i }));
    const dialog = screen.getByRole('dialog', { name: /delete rock night/i });
    await userEvent.click(within(dialog).getByRole('button', { name: /yes, delete/i }));

    await waitFor(() => expect(screen.queryByRole('article', { name: 'Rock Night' })).not.toBeInTheDocument());
    expect(deleted).toBe('e-1');
    expect(screen.getByRole('status')).toHaveTextContent(/deleted rock night/i);
  });

  it('explains when an event with bookings cannot be deleted', async () => {
    await openAdmin();
    server.use(
      http.delete('/api/events/:id', () =>
        HttpResponse.json(apiError('EVENT_HAS_BOOKINGS', 'Event has confirmed bookings'), { status: 409 }),
      ),
    );
    await userEvent.click(within(card('Rock Night')).getByRole('button', { name: /delete/i }));
    const dialog = screen.getByRole('dialog', { name: /delete rock night/i });
    await userEvent.click(within(dialog).getByRole('button', { name: /yes, delete/i }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Event has confirmed bookings');
    expect(card('Rock Night')).toBeInTheDocument();
  });

  it('adds seats and shows the new total', async () => {
    await openAdmin();
    let body: unknown;
    server.use(
      http.post('/api/events/:id/add-seats', async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ event: { ...rock, seatsAvailable: 250 } });
      }),
    );

    await userEvent.click(within(card('Rock Night')).getByRole('button', { name: /add seats/i }));
    const dialog = screen.getByRole('dialog', { name: /add seats to rock night/i });
    await userEvent.type(field(dialog, /seats to add/i), '50');
    await userEvent.click(within(dialog).getByRole('button', { name: /^add seats$/i }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(body).toEqual({ seats: 50 });
    expect(card('Rock Night')).toHaveTextContent('250 seats');
  });

  it.each(['0', '100001', '2.5'])('rejects adding %s seats', async (value) => {
    await openAdmin();
    await userEvent.click(within(card('Rock Night')).getByRole('button', { name: /add seats/i }));
    const dialog = screen.getByRole('dialog', { name: /add seats to rock night/i });
    await userEvent.type(field(dialog, /seats to add/i), value);
    await userEvent.click(within(dialog).getByRole('button', { name: /^add seats$/i }));
    expect(dialog).toHaveTextContent(/whole number from 1 to 100,000/i);
  });

  it('shows a refusal to add seats', async () => {
    await openAdmin();
    server.use(
      http.post('/api/events/:id/add-seats', () =>
        HttpResponse.json(apiError('EVENT_ALREADY_STARTED', 'Event has already started'), { status: 409 }),
      ),
    );
    await userEvent.click(within(card('Rock Night')).getByRole('button', { name: /add seats/i }));
    const dialog = screen.getByRole('dialog', { name: /add seats to rock night/i });
    await userEvent.type(field(dialog, /seats to add/i), '5');
    await userEvent.click(within(dialog).getByRole('button', { name: /^add seats$/i }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Event has already started');
  });

  it('shows an empty state', async () => {
    await openAdmin([]);
    expect(await screen.findByText(/no upcoming events/i)).toBeInTheDocument();
  });
});
