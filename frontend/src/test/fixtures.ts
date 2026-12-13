import type { Event, User } from '../api/types';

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

/** Body of an error response, shaped as in docs/api-contract.md. */
export function apiError(code: string, message: string) {
  return { error: { code, message } };
}
