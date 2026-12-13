import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { server } from '../test/server';
import { renderApp, signIn, TOKEN } from '../test/renderApp';
import { apiError, makeBooking, makeEvent, PAST } from '../test/fixtures';
import type { Attendee, Event } from '../api/types';
import { bookingReference } from '../lib/checkout';

const rock = makeEvent({ seatsAvailable: 5 });
const soldOut = makeEvent({ id: 'e-3', code: 'FINAL', name: 'Cup Final', category: 'sports', seatsAvailable: 0 });
const started = makeEvent({ id: 'e-4', code: 'LIVE', name: 'Live Now', startsAt: PAST });
const ASHA: Attendee = { name: 'Asha', email: 'asha@example.com', phone: '+91 98765 43210' };
const BOOKING_ID = '1a2b3c4d-0000-4000-8000-000000000000';

function mockList(events: Event[]) {
  server.use(http.get('/api/events', () => HttpResponse.json({ events })));
}

/** Serves GET /api/events/:id from the given events; anything else is a 404. */
function mockEvent(...events: Event[]) {
  server.use(
    http.get('/api/events/:id', ({ params }) => {
      const event = events.find((e) => e.id === params.id);
      return event ? HttpResponse.json({ event }) : HttpResponse.json(apiError('EVENT_NOT_FOUND', 'Event not found'), { status: 404 });
    }),
  );
}

/** Mocks booking and returns what the server received. */
function mockBook(attendee: Attendee = ASHA) {
  const seen: { body: unknown; auth: string | null; eventId: unknown } = { body: undefined, auth: null, eventId: undefined };
  server.use(
    http.post('/api/events/:id/book', async ({ request, params }) => {
      seen.body = await request.json();
      seen.auth = request.headers.get('Authorization');
      seen.eventId = params.id;
      const { tickets } = seen.body as { tickets: number };
      return HttpResponse.json({ booking: makeBooking({ id: BOOKING_ID, tickets, totalPriceCents: tickets * rock.ticketPriceCents, attendee }) }, { status: 201 });
    }),
  );
  return seen;
}

function bookButton(eventName: string) {
  return within(screen.getByRole('article', { name: eventName })).getByRole('button', { name: /book/i });
}

async function openCheckout(event: Event = rock) {
  mockEvent(event);
  renderApp(`/events/${event.id}/checkout`);
  return screen.findByRole('heading', { level: 1, name: /checkout/i });
}

async function setTickets(value: string) {
  const input = screen.getByLabelText(/tickets/i);
  await userEvent.clear(input);
  await userEvent.type(input, value);
}

const click = (name: RegExp) => userEvent.click(screen.getByRole('button', { name }));
const back = () => userEvent.click(screen.getByRole('link', { name: /^back$/i }));

async function toDetails(tickets?: string) {
  if (tickets) await setTickets(tickets);
  await click(/continue/i);
}

async function toReview(phone = ASHA.phone) {
  await userEvent.type(screen.getByLabelText(/phone/i), phone);
  await click(/review order/i);
}

beforeEach(() => signIn());

describe('Book button on the event list', () => {
  it('is disabled for a sold out event', async () => {
    mockList([soldOut]);
    renderApp('/events');
    await screen.findByRole('article', { name: 'Cup Final' });
    expect(bookButton('Cup Final')).toBeDisabled();
  });

  it('is disabled for an event that has already started', async () => {
    mockList([started]);
    renderApp('/events');
    const article = await screen.findByRole('article', { name: 'Live Now' });
    expect(bookButton('Live Now')).toBeDisabled();
    expect(article).toHaveTextContent(/already started/i);
  });

  it('opens the checkout page for an upcoming event with seats', async () => {
    mockList([rock]);
    mockEvent(rock);
    renderApp('/events');
    await screen.findByRole('article', { name: 'Rock Night' });

    await userEvent.click(bookButton('Rock Night'));

    expect(await screen.findByRole('heading', { level: 1, name: /checkout/i })).toBeInTheDocument();
  });

  it('links the event name to its page', async () => {
    mockList([rock]);
    renderApp('/events');
    const article = await screen.findByRole('article', { name: 'Rock Night' });
    expect(within(article).getByRole('link', { name: 'Rock Night' })).toHaveAttribute('href', `/events/${rock.id}`);
  });
});

describe('event page', () => {
  it('shows the event details and a way to get tickets', async () => {
    mockEvent(rock);
    renderApp(`/events/${rock.id}`);

    expect(await screen.findByRole('heading', { level: 1, name: 'Rock Night' })).toBeInTheDocument();
    const page = screen.getByRole('article', { name: 'Rock Night' });
    expect(page).toHaveTextContent('City Arena');
    expect(page).toHaveTextContent('$49.99 per ticket');
    expect(page).toHaveTextContent('ROCK-2099');
    expect(page).toHaveTextContent(/only 5 seats left/i);
    expect(screen.getByRole('heading', { name: /about this event/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /get tickets/i })).toHaveAttribute('href', `/events/${rock.id}/checkout`);
    expect(screen.getByRole('link', { name: /concerts/i })).toHaveAttribute('href', '/category/concert');
  });

  it('shows plenty of seats without a warning', async () => {
    const roomy = makeEvent({ seatsAvailable: 200 });
    mockEvent(roomy);
    renderApp(`/events/${roomy.id}`);
    const tickets = await screen.findByRole('complementary', { name: /tickets/i });
    expect(tickets).toHaveTextContent('200 seats left');
    expect(tickets).not.toHaveTextContent(/only/i);
  });

  it.each([
    [soldOut, /sold out/i],
    [started, /already started/i],
  ])('offers no tickets when they cannot be bought (%#)', async (event, message) => {
    mockEvent(event);
    renderApp(`/events/${event.id}`);
    const tickets = await screen.findByRole('complementary', { name: /tickets/i });
    expect(tickets).toHaveTextContent(message);
    expect(screen.queryByRole('link', { name: /get tickets/i })).not.toBeInTheDocument();
  });

  it('says when the event does not exist', async () => {
    mockEvent();
    renderApp('/events/nope');
    expect(await screen.findByRole('heading', { level: 1, name: /event not found/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /back to all events/i })).toHaveAttribute('href', '/events');
  });

  it('shows other errors from the server', async () => {
    server.use(http.get('/api/events/:id', () => HttpResponse.json(apiError('INTERNAL_ERROR', 'Unexpected server error'), { status: 500 })));
    renderApp(`/events/${rock.id}`);
    expect(await screen.findByRole('alert')).toHaveTextContent('Unexpected server error');
  });
});

describe('checkout: tickets step', () => {
  it('starts with one ticket, the steps and the order summary', async () => {
    await openCheckout();

    expect(screen.getByRole('list', { name: /checkout steps/i })).toHaveTextContent(/tickets.*your details.*review and confirm/i);
    expect(screen.getByLabelText(/tickets/i)).toHaveValue(1);
    expect(screen.getByLabelText(/tickets/i)).toHaveFocus();
    const summary = screen.getByRole('complementary', { name: /order summary/i });
    expect(summary).toHaveTextContent('Rock Night');
    expect(summary).toHaveTextContent('City Arena');
    expect(screen.getByTestId('booking-total')).toHaveTextContent('$49.99');
  });

  it('updates the total as the ticket count changes', async () => {
    await openCheckout();
    await setTickets('3');
    expect(screen.getByTestId('booking-total')).toHaveTextContent('$149.97');
  });

  it.each([
    ['0', /whole number of tickets, at least 1/i],
    ['2.5', /whole number of tickets, at least 1/i],
    ['6', /only 5 seats left/i],
  ])('blocks %s tickets', async (value, message) => {
    await openCheckout();
    await setTickets(value);
    expect(screen.getByText(message)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /continue/i })).toBeDisabled();
  });

  it('cancels back to the event page', async () => {
    await openCheckout();
    expect(screen.getByRole('link', { name: /^cancel$/i })).toHaveAttribute('href', `/events/${rock.id}`);
  });

  it.each([
    [soldOut, /sold out/i],
    [started, /already started/i],
  ])('is unavailable when tickets cannot be bought (%#)', async (event, message) => {
    mockEvent(event);
    renderApp(`/events/${event.id}/checkout`);
    expect(await screen.findByRole('heading', { level: 1, name: /tickets unavailable/i })).toBeInTheDocument();
    expect(screen.getByText(message)).toBeInTheDocument();
  });

  it('says when the event does not exist', async () => {
    mockEvent();
    renderApp('/events/nope/checkout');
    expect(await screen.findByRole('heading', { level: 1, name: /event not found/i })).toBeInTheDocument();
  });
});

describe('checkout: each step is its own page', () => {
  it('moves through /tickets, /details and /review', async () => {
    await openCheckout();
    expect(screen.getByRole('heading', { name: /how many tickets/i })).toBeInTheDocument();

    await toDetails('2');
    expect(screen.getByRole('heading', { level: 2, name: /your details/i })).toBeInTheDocument();
    expect(screen.queryByLabelText(/tickets/i)).not.toBeInTheDocument();

    await toReview();
    expect(screen.getByRole('heading', { name: /review and confirm/i })).toBeInTheDocument();
    expect(screen.queryByLabelText(/phone/i)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^back$/i })).toHaveAttribute('href', `/events/${rock.id}/checkout/details`);
  });

  it('keeps what was entered when a step page is opened again', async () => {
    sessionStorage.setItem(`encore.checkout.${rock.id}`, JSON.stringify({ tickets: '3', attendee: ASHA }));
    mockEvent(rock);
    renderApp(`/events/${rock.id}/checkout/review`);

    expect(await screen.findByRole('heading', { name: /review and confirm/i })).toBeInTheDocument();
    expect(screen.getByText('3 tickets')).toBeInTheDocument();
    expect(screen.getByText(ASHA.phone)).toBeInTheDocument();
  });

  it('sends a review page with missing details back to the details step', async () => {
    mockEvent(rock);
    renderApp(`/events/${rock.id}/checkout/review`);
    expect(await screen.findByRole('heading', { level: 2, name: /your details/i })).toBeInTheDocument();
  });

  it('sends a later step with a bad ticket count back to the tickets step', async () => {
    sessionStorage.setItem(`encore.checkout.${rock.id}`, JSON.stringify({ tickets: '99', attendee: ASHA }));
    mockEvent(rock);
    renderApp(`/events/${rock.id}/checkout/details`);
    expect(await screen.findByRole('heading', { name: /how many tickets/i })).toBeInTheDocument();
  });

  it('starts over if the saved checkout is unreadable, and opens /tickets for an unknown step', async () => {
    sessionStorage.setItem(`encore.checkout.${rock.id}`, '{not json');
    mockEvent(rock);
    renderApp(`/events/${rock.id}/checkout/somewhere`);
    expect(await screen.findByRole('heading', { name: /how many tickets/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/tickets/i)).toHaveValue(1);
  });

  it('forgets the checkout once the booking is made', async () => {
    mockBook();
    await openCheckout();
    await toDetails();
    await toReview();
    await click(/confirm booking/i);
    await screen.findByRole('heading', { level: 1, name: /you're going/i });
    expect(sessionStorage.getItem(`encore.checkout.${rock.id}`)).toBeNull();
  });
});

describe('checkout: details step', () => {
  it('asks for name, email and phone, filled in from the account where it can', async () => {
    await openCheckout();
    await toDetails('2');

    expect(screen.getByLabelText(/full name/i)).toHaveValue('Asha');
    expect(screen.getByLabelText(/full name/i)).toHaveFocus();
    expect(screen.getByLabelText(/email/i)).toHaveValue('asha@example.com');
    expect(screen.getByLabelText(/phone/i)).toHaveValue('');
    expect(screen.getByTestId('booking-total')).toHaveTextContent('$99.98');
  });

  it('shows what is wrong and stays on the step', async () => {
    await openCheckout();
    await toDetails();

    await userEvent.clear(screen.getByLabelText(/full name/i));
    await userEvent.clear(screen.getByLabelText(/email/i));
    await userEvent.type(screen.getByLabelText(/email/i), 'not-an-email');
    await toReview('12ab');

    expect(screen.getByText('Enter the attendee name')).toBeInTheDocument();
    expect(screen.getByText('Enter a valid email')).toBeInTheDocument();
    expect(screen.getByText(/phone number using digits/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/phone/i)).toHaveAttribute('aria-invalid', 'true');
    expect(screen.queryByRole('heading', { name: /review and confirm/i })).not.toBeInTheDocument();
  });

  it.each([
    ['too few digits', '12345'],
    ['too many digits', '1234567890123456'],
  ])('rejects a phone with %s', async (_label, phone) => {
    await openCheckout();
    await toDetails();
    await toReview(phone);
    expect(screen.getByText(/7 to 15 digits/i)).toBeInTheDocument();
  });

  it('rejects a name over 100 characters', async () => {
    await openCheckout();
    await toDetails();
    const name = screen.getByLabelText(/full name/i);
    await userEvent.clear(name);
    await userEvent.click(name);
    await userEvent.paste('a'.repeat(101));
    await toReview();
    expect(screen.getByText(/at most 100 characters/i)).toBeInTheDocument();
  });

  it('goes back to the tickets step keeping the count', async () => {
    await openCheckout();
    await toDetails('4');
    await back();
    expect(screen.getByLabelText(/tickets/i)).toHaveValue(4);
  });
});

describe('checkout: review and confirm', () => {
  it('shows the trimmed details, books, and opens the confirmation with a booking reference', async () => {
    const attendee = { name: 'Ravi Kumar', email: 'ravi@example.com', phone: '9876543210' };
    const seen = mockBook(attendee);
    await openCheckout();
    await toDetails('3');
    const name = screen.getByLabelText(/full name/i);
    await userEvent.clear(name);
    await userEvent.type(name, '  Ravi Kumar ');
    const email = screen.getByLabelText(/email/i);
    await userEvent.clear(email);
    await userEvent.type(email, ' ravi@example.com ');
    await toReview(' 9876543210 ');

    expect(screen.getByRole('heading', { name: /review and confirm/i })).toBeInTheDocument();
    expect(screen.getByText('Ravi Kumar')).toBeInTheDocument();
    expect(screen.getByText('ravi@example.com')).toBeInTheDocument();
    expect(screen.getByText('3 tickets')).toBeInTheDocument();

    await click(/confirm booking/i);

    expect(await screen.findByRole('heading', { level: 1, name: /you're going/i })).toBeInTheDocument();
    expect(screen.getByText(bookingReference(BOOKING_ID))).toBeInTheDocument();
    expect(screen.getByText('$149.97')).toBeInTheDocument();
    expect(screen.getByText('Ravi Kumar')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /view my bookings/i })).toHaveAttribute('href', '/bookings');
    expect(seen).toEqual({ body: { tickets: 3, attendee }, auth: `Bearer ${TOKEN}`, eventId: rock.id });
  });

  it.each([
    ['INSUFFICIENT_SEATS', 'Not enough seats available'],
    ['EVENT_ALREADY_STARTED', 'Event has already started'],
  ])('shows %s from the server and stays on the review step', async (code, message) => {
    server.use(http.post('/api/events/:id/book', () => HttpResponse.json(apiError(code, message), { status: 409 })));
    await openCheckout();
    await toDetails();
    await toReview();

    await click(/confirm booking/i);

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(screen.getByRole('button', { name: /confirm booking/i })).toBeEnabled();
  });

  it('goes back to the details step keeping what was typed', async () => {
    await openCheckout();
    await toDetails();
    await toReview();
    await back();
    expect(screen.getByLabelText(/phone/i)).toHaveValue(ASHA.phone);
  });
});

describe('confirmation page', () => {
  function mockMyBookings(bookings = [makeBooking({ id: BOOKING_ID, attendee: ASHA })]) {
    server.use(http.get('/api/bookings/me', () => HttpResponse.json({ bookings })));
  }

  it('finds the booking again after a reload', async () => {
    mockMyBookings();
    renderApp(`/bookings/${BOOKING_ID}/confirmation`);
    expect(await screen.findByRole('heading', { level: 1, name: /you're going/i })).toBeInTheDocument();
    expect(screen.getByText(bookingReference(BOOKING_ID))).toBeInTheDocument();
    expect(screen.getByText('Asha', { selector: 'dd' })).toBeInTheDocument();
  });

  it('works for a booking made without attendee details', async () => {
    mockMyBookings([makeBooking({ id: BOOKING_ID })]);
    renderApp(`/bookings/${BOOKING_ID}/confirmation`);
    expect(await screen.findByRole('heading', { level: 1, name: /you're going/i })).toBeInTheDocument();
    expect(screen.queryByText(/attendee/i)).not.toBeInTheDocument();
  });

  it('says when the booking is not one of yours', async () => {
    mockMyBookings([]);
    renderApp(`/bookings/${BOOKING_ID}/confirmation`);
    expect(await screen.findByRole('heading', { level: 1, name: /booking not found/i })).toBeInTheDocument();
  });

  it('shows an error when bookings cannot be loaded', async () => {
    server.use(http.get('/api/bookings/me', () => HttpResponse.json(apiError('INTERNAL_ERROR', 'Unexpected server error'), { status: 500 })));
    renderApp(`/bookings/${BOOKING_ID}/confirmation`);
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Unexpected server error'));
  });
});

describe('bookingReference', () => {
  it('makes a short uppercase reference from the booking id', () => {
    expect(bookingReference('1a2b3c4d-5e6f-4000-8000-000000000000')).toBe('ENC-1A2B3C4D');
  });
});
