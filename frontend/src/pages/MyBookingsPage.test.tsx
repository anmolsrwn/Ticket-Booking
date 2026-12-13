import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { server } from '../test/server';
import { renderApp, signIn, TOKEN } from '../test/renderApp';
import { apiError, makeBooking, makeEvent, PAST } from '../test/fixtures';
import type { Booking } from '../api/types';

const upcoming = makeBooking({ id: 'b-1', tickets: 2 });
const cancelled = makeBooking({
  id: 'b-2',
  status: 'cancelled',
  canCancel: false,
  cancelledAt: '2026-12-12T10:00:00.000Z',
  event: { ...makeBooking().event, id: 'e-2', name: 'Dev Summit', category: 'conference' },
});
const past = makeBooking({
  id: 'b-3',
  canCancel: false,
  event: { ...makeBooking().event, id: 'e-3', name: 'Old Gig', startsAt: PAST },
});

function mockBookings(bookings: Booking[]) {
  const seen: { auth: string | null } = { auth: null };
  server.use(
    http.get('/api/bookings/me', ({ request }) => {
      seen.auth = request.headers.get('Authorization');
      return HttpResponse.json({ bookings });
    }),
  );
  return seen;
}

function row(name: string) {
  return screen.getByRole('article', { name });
}

beforeEach(() => signIn());

describe('my bookings', () => {
  it('is linked from the header', async () => {
    server.use(http.get('/api/events', () => HttpResponse.json({ events: [makeEvent()] })));
    mockBookings([]);
    renderApp('/');
    await userEvent.click(screen.getByRole('link', { name: /my bookings/i }));
    expect(await screen.findByRole('heading', { level: 1, name: /my bookings/i })).toBeInTheDocument();
  });

  it('needs a login', () => {
    localStorage.clear();
    renderApp('/bookings');
    expect(screen.getByRole('heading', { level: 1, name: /log in/i })).toBeInTheDocument();
  });

  it('lists each booking with tickets, total, date and status', async () => {
    const seen = mockBookings([upcoming, cancelled, past]);
    renderApp('/bookings');

    const first = await screen.findByRole('article', { name: 'Rock Night' });
    expect(first).toHaveTextContent('City Arena');
    expect(first).toHaveTextContent('2 tickets');
    expect(first).toHaveTextContent('$99.98');
    expect(first).toHaveTextContent(/confirmed/i);
    expect(row('Dev Summit')).toHaveTextContent(/cancelled/i);
    expect(row('Old Gig')).toHaveTextContent(/event has started/i);
    expect(seen.auth).toBe(`Bearer ${TOKEN}`);
  });

  it('shows who each booking is for, when the details were given', async () => {
    const withAttendee = { ...upcoming, attendee: { name: 'Ravi Kumar', email: 'ravi@example.com', phone: '+91 98765 43210' } };
    mockBookings([withAttendee, cancelled]);
    renderApp('/bookings');

    const first = await screen.findByRole('article', { name: 'Rock Night' });
    expect(first).toHaveTextContent('For Ravi Kumar · ravi@example.com · +91 98765 43210');
    expect(row('Dev Summit')).not.toHaveTextContent(/for /i);
  });

  it('offers Cancel only where the server says it is allowed', async () => {
    mockBookings([upcoming, cancelled, past]);
    renderApp('/bookings');
    await screen.findByRole('article', { name: 'Rock Night' });

    expect(within(row('Rock Night')).getByRole('button', { name: /cancel booking/i })).toBeInTheDocument();
    expect(within(row('Dev Summit')).queryByRole('button', { name: /cancel/i })).not.toBeInTheDocument();
    expect(within(row('Old Gig')).queryByRole('button', { name: /cancel/i })).not.toBeInTheDocument();
  });

  it('shows an empty state with a link to events', async () => {
    mockBookings([]);
    renderApp('/bookings');
    expect(await screen.findByText(/no bookings yet/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /browse events/i })).toHaveAttribute('href', '/');
  });

  it('shows a load error with retry', async () => {
    mockBookings([upcoming]);
    server.use(
      http.get('/api/bookings/me', () => HttpResponse.json(apiError('INTERNAL_ERROR', 'Unexpected server error'), { status: 500 }), {
        once: true,
      }),
    );
    renderApp('/bookings');
    expect(await screen.findByRole('alert')).toHaveTextContent('Unexpected server error');
    await userEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(await screen.findByRole('article', { name: 'Rock Night' })).toBeInTheDocument();
  });
});

describe('cancelling a booking', () => {
  it('asks to confirm, cancels and shows the booking as cancelled', async () => {
    mockBookings([upcoming]);
    let called = '';
    server.use(
      http.post('/api/bookings/:id/cancel', ({ params, request }) => {
        called = `${params.id} ${request.headers.get('Authorization')}`;
        return HttpResponse.json({
          booking: { ...upcoming, status: 'cancelled', canCancel: false, cancelledAt: '2026-12-13T10:00:00.000Z' },
        });
      }),
    );
    renderApp('/bookings');
    await screen.findByRole('article', { name: 'Rock Night' });

    await userEvent.click(within(row('Rock Night')).getByRole('button', { name: /cancel booking/i }));
    const dialog = screen.getByRole('dialog', { name: /cancel this booking/i });
    expect(dialog).toHaveTextContent(/2 tickets for rock night/i);
    await userEvent.click(within(dialog).getByRole('button', { name: /yes, cancel/i }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(called).toBe(`b-1 Bearer ${TOKEN}`);
    expect(row('Rock Night')).toHaveTextContent(/cancelled/i);
    expect(within(row('Rock Night')).queryByRole('button', { name: /cancel/i })).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(/booking cancelled/i);
  });

  it('keeps the booking when the user backs out', async () => {
    mockBookings([upcoming]);
    renderApp('/bookings');
    await screen.findByRole('article', { name: 'Rock Night' });

    await userEvent.click(within(row('Rock Night')).getByRole('button', { name: /cancel booking/i }));
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /keep booking/i }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(row('Rock Night')).toHaveTextContent(/confirmed/i);
  });

  it('shows a server refusal and refreshes the list', async () => {
    const list = { bookings: [upcoming] };
    server.use(http.get('/api/bookings/me', () => HttpResponse.json(list)));
    server.use(
      http.post('/api/bookings/:id/cancel', () => {
        list.bookings = [{ ...upcoming, canCancel: false }];
        return HttpResponse.json(apiError('EVENT_ALREADY_STARTED', 'Event has already started'), { status: 409 });
      }),
    );
    renderApp('/bookings');
    await screen.findByRole('article', { name: 'Rock Night' });

    await userEvent.click(within(row('Rock Night')).getByRole('button', { name: /cancel booking/i }));
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /yes, cancel/i }));

    expect(await within(screen.getByRole('dialog')).findByRole('alert')).toHaveTextContent('Event has already started');
    await waitFor(() =>
      expect(within(row('Rock Night')).queryByRole('button', { name: /cancel booking/i })).not.toBeInTheDocument(),
    );
  });
});
