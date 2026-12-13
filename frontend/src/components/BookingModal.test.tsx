import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { server } from '../test/server';
import { renderApp, signIn, TOKEN } from '../test/renderApp';
import { apiError, makeEvent, PAST } from '../test/fixtures';
import type { Booking, Event } from '../api/types';

const rock = makeEvent({ seatsAvailable: 5 });
const soldOut = makeEvent({ id: 'e-3', code: 'FINAL', name: 'Cup Final', category: 'sports', seatsAvailable: 0 });
const started = makeEvent({ id: 'e-4', code: 'LIVE', name: 'Live Now', startsAt: PAST });

/** Serves the list from a variable so a test can change seats after booking. */
function mockList(initial: Event[]) {
  const list = { events: initial };
  server.use(http.get('/api/events', () => HttpResponse.json({ events: list.events })));
  return list;
}

function makeBooking(event: Event, tickets: number): Booking {
  return {
    id: 'b-1',
    tickets,
    unitPriceCents: event.ticketPriceCents,
    totalPriceCents: event.ticketPriceCents * tickets,
    status: 'confirmed',
    bookedAt: '2026-12-13T10:00:00.000Z',
    cancelledAt: null,
    canCancel: true,
    event: { id: event.id, code: event.code, name: event.name, venue: event.venue, category: event.category, startsAt: event.startsAt },
  };
}

function bookButton(eventName: string) {
  return within(screen.getByRole('article', { name: eventName })).getByRole('button', { name: /book/i });
}

async function openBooking(eventName: string) {
  await userEvent.click(bookButton(eventName));
  return screen.getByRole('dialog', { name: new RegExp(`book .*${eventName}`, 'i') });
}

async function setTickets(dialog: HTMLElement, value: string) {
  const input = within(dialog).getByLabelText(/tickets/i);
  await userEvent.clear(input);
  await userEvent.type(input, value);
}

beforeEach(() => signIn());

describe('Book button', () => {
  it('is disabled for a sold out event', async () => {
    mockList([soldOut]);
    renderApp('/');
    await screen.findByRole('article', { name: 'Cup Final' });
    expect(bookButton('Cup Final')).toBeDisabled();
  });

  it('is disabled for an event that has already started', async () => {
    mockList([started]);
    renderApp('/');
    const article = await screen.findByRole('article', { name: 'Live Now' });
    expect(bookButton('Live Now')).toBeDisabled();
    expect(article).toHaveTextContent(/already started/i);
  });

  it('is enabled for an upcoming event with seats', async () => {
    mockList([rock]);
    renderApp('/');
    await screen.findByRole('article', { name: 'Rock Night' });
    expect(bookButton('Rock Night')).toBeEnabled();
  });
});

describe('booking modal', () => {
  it('opens with the event details, one ticket and the total', async () => {
    mockList([rock]);
    renderApp('/');
    await screen.findByRole('article', { name: 'Rock Night' });

    const dialog = await openBooking('Rock Night');

    expect(dialog).toHaveTextContent('City Arena');
    expect(dialog).toHaveTextContent('$49.99 each');
    expect(dialog).toHaveTextContent('5 seats left');
    expect(within(dialog).getByLabelText(/tickets/i)).toHaveValue(1);
    expect(within(dialog).getByLabelText(/tickets/i)).toHaveFocus();
    expect(within(dialog).getByTestId('booking-total')).toHaveTextContent('$49.99');
  });

  it('updates the total as the ticket count changes', async () => {
    mockList([rock]);
    renderApp('/');
    await screen.findByRole('article', { name: 'Rock Night' });
    const dialog = await openBooking('Rock Night');

    await setTickets(dialog, '3');

    expect(within(dialog).getByTestId('booking-total')).toHaveTextContent('$149.97');
  });

  it.each([
    ['0', /whole number of tickets, at least 1/i],
    ['2.5', /whole number of tickets, at least 1/i],
    ['6', /only 5 seats left/i],
  ])('blocks %s tickets', async (value, message) => {
    mockList([rock]);
    renderApp('/');
    await screen.findByRole('article', { name: 'Rock Night' });
    const dialog = await openBooking('Rock Night');

    await setTickets(dialog, value);

    expect(within(dialog).getByText(message)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: /confirm booking/i })).toBeDisabled();
  });

  it('books the tickets, confirms and refreshes the seats', async () => {
    const list = mockList([rock]);
    let body: unknown;
    let auth: string | null = null;
    server.use(
      http.post('/api/events/:id/book', async ({ request, params }) => {
        expect(params.id).toBe(rock.id);
        body = await request.json();
        auth = request.headers.get('Authorization');
        list.events = [{ ...rock, seatsAvailable: 2 }];
        return HttpResponse.json({ booking: makeBooking(rock, 3) }, { status: 201 });
      }),
    );
    renderApp('/');
    await screen.findByRole('article', { name: 'Rock Night' });
    const dialog = await openBooking('Rock Night');

    await setTickets(dialog, '3');
    await userEvent.click(within(dialog).getByRole('button', { name: /confirm booking/i }));

    expect(await within(dialog).findByRole('status')).toHaveTextContent(/booked 3 tickets for rock night/i);
    expect(dialog).toHaveTextContent('$149.97');
    expect(body).toEqual({ tickets: 3 });
    expect(auth).toBe(`Bearer ${TOKEN}`);

    await userEvent.click(within(dialog).getByRole('button', { name: /done/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('article', { name: 'Rock Night' })).toHaveTextContent('2 seats left'));
  });

  it.each([
    ['INSUFFICIENT_SEATS', 'Not enough seats available'],
    ['EVENT_ALREADY_STARTED', 'Event has already started'],
  ])('shows %s from the server and refreshes the list', async (code, message) => {
    const list = mockList([rock]);
    server.use(
      http.post('/api/events/:id/book', () => {
        list.events = [{ ...rock, seatsAvailable: 1 }];
        return HttpResponse.json(apiError(code, message), { status: 409 });
      }),
    );
    renderApp('/');
    await screen.findByRole('article', { name: 'Rock Night' });
    const dialog = await openBooking('Rock Night');

    await userEvent.click(within(dialog).getByRole('button', { name: /confirm booking/i }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(message);
    await waitFor(() => expect(screen.getByRole('article', { name: 'Rock Night' })).toHaveTextContent('1 seat left'));
  });

  it('closes with Cancel or Escape without booking', async () => {
    mockList([rock]);
    renderApp('/');
    await screen.findByRole('article', { name: 'Rock Night' });

    const dialog = await openBooking('Rock Night');
    await userEvent.click(within(dialog).getByRole('button', { name: /cancel/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await openBooking('Rock Night');
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
