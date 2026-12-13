import type { Booking, Event, User } from '../api/types';

export const FUTURE = '2099-03-01T18:30:00.000Z';
export const PAST = '2000-01-01T10:00:00.000Z';

export function makeUser(overrides: Partial<User> = {}): User {
  return { id: 'u-1', name: 'Asha', email: 'asha@example.com', role: 'user', ...overrides };
}

export function makeEvent(overrides: Partial<Event> = {}): Event {
  return {
    id: 'e-1',
    code: 'ROCK-2099',
    name: 'Rock Night',
    venue: 'City Arena',
    category: 'concert',
    startsAt: FUTURE,
    ticketPriceCents: 4999,
    seatsAvailable: 200,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

export function makeBooking(overrides: Partial<Booking> = {}): Booking {
  const event = makeEvent();
  return {
    id: 'b-1',
    tickets: 2,
    unitPriceCents: event.ticketPriceCents,
    totalPriceCents: event.ticketPriceCents * (overrides.tickets ?? 2),
    status: 'confirmed',
    bookedAt: '2026-12-10T10:00:00.000Z',
    cancelledAt: null,
    canCancel: true,
    attendee: null,
    event: { id: event.id, code: event.code, name: event.name, venue: event.venue, category: event.category, startsAt: event.startsAt },
    ...overrides,
  };
}

/** Body of an error response, shaped as in docs/api-contract.md. */
export function apiError(code: string, message: string) {
  return { error: { code, message } };
}
