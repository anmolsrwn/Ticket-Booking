import { pool } from '../../src/db/pool';
import { signToken } from '../../src/auth/tokens';
import type { Role } from '../../src/auth/types';

let counter = 0;

/** Inserts a user straight into the DB and returns its id and a valid token. */
export async function createUser(role: Role = 'user'): Promise<{ id: string; token: string; auth: string }> {
  counter += 1;
  const { rows } = await pool.query<{ id: string }>(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ($1, $2, 'not-a-real-hash', $3) RETURNING id`,
    [`User ${counter}`, `user${counter}@example.com`, role],
  );
  const id = rows[0].id;
  const token = signToken({ id, role });
  return { id, token, auth: `Bearer ${token}` };
}

/** An ISO timestamp `days` from now (negative for the past). */
export function daysFromNow(days: number): string {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
}

/** A valid create/update body for POST/PUT /api/events. */
export function eventBody(overrides: Record<string, unknown> = {}) {
  counter += 1;
  return {
    code: `EVT-${counter}`,
    name: 'Rock Night',
    venue: 'City Arena',
    category: 'concert',
    startsAt: daysFromNow(10),
    ticketPriceCents: 4999,
    seatsAvailable: 100,
    ...overrides,
  };
}

export interface EventRowInput {
  code?: string;
  name?: string;
  venue?: string;
  category?: string;
  startsAt?: string;
  ticketPriceCents?: number;
  seatsAvailable?: number;
}

/**
 * Inserts an event straight into the DB, bypassing API validation.
 * Useful for events in the past, which the API refuses to create.
 */
export async function insertEvent(input: EventRowInput = {}): Promise<string> {
  const body = eventBody(input as Record<string, unknown>);
  const { rows } = await pool.query<{ id: string }>(
    `INSERT INTO events (code, name, venue, category, starts_at, ticket_price_cents, seats_available)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
    [body.code, body.name, body.venue, body.category, body.startsAt, body.ticketPriceCents, body.seatsAvailable],
  );
  return rows[0].id;
}

/** Inserts a booking straight into the DB. */
export async function insertBooking(input: {
  userId: string;
  eventId: string;
  tickets?: number;
  unitPriceCents?: number;
  status?: 'confirmed' | 'cancelled';
}): Promise<string> {
  const tickets = input.tickets ?? 1;
  const unit = input.unitPriceCents ?? 1000;
  const status = input.status ?? 'confirmed';
  const { rows } = await pool.query<{ id: string }>(
    `INSERT INTO bookings (user_id, event_id, tickets, unit_price_cents, total_price_cents, status, cancelled_at)
     VALUES ($1, $2, $3, $4, $5, $6::booking_status, CASE WHEN $6::booking_status = 'cancelled' THEN now() END) RETURNING id`,
    [input.userId, input.eventId, tickets, unit, tickets * unit, status],
  );
  return rows[0].id;
}

export async function seatsOf(eventId: string): Promise<number> {
  const { rows } = await pool.query<{ seats_available: number }>(
    'SELECT seats_available FROM events WHERE id = $1',
    [eventId],
  );
  return rows[0].seats_available;
}
