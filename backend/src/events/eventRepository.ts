import type { PoolClient } from 'pg';
import { isUniqueViolation } from '../db/errors';
import { pool } from '../db/pool';
import type { Category, Event, EventFilters, EventInput } from './types';

interface EventRow {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: Category;
  starts_at: Date;
  ticket_price_cents: number;
  seats_available: number;
  created_at: Date;
  updated_at: Date;
}

function toEvent(row: EventRow): Event {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    venue: row.venue,
    category: row.category,
    startsAt: row.starts_at.toISOString(),
    ticketPriceCents: row.ticket_price_cents,
    seatsAvailable: row.seats_available,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

/** Escapes LIKE wildcards so user text is matched literally. */
function likePattern(text: string): string {
  return `%${text.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
}

/** True when a write failed because the event code is already used. */
export function isDuplicateCode(error: unknown): boolean {
  return isUniqueViolation(error, 'events_code_key');
}

/** Plain SQL access to the events table. */
export const eventRepository = {
  async findById(id: string, client: Pick<PoolClient, 'query'> = pool): Promise<Event | null> {
    const { rows } = await client.query<EventRow>('SELECT * FROM events WHERE id = $1', [id]);
    return rows[0] ? toEvent(rows[0]) : null;
  },

  /** Upcoming events matching every given filter, soonest first. */
  async findUpcoming(filters: EventFilters = {}): Promise<Event[]> {
    const conditions = ['starts_at > now()'];
    const values: unknown[] = [];
    const add = (sql: string, value: unknown) => {
      values.push(value);
      conditions.push(sql.replace('?', `$${values.length}`));
    };

    if (filters.text) {
      // Matches the name, venue or category, or a category named in the text ("rock concerts").
      values.push(likePattern(filters.text), filters.text);
      const [pattern, text] = [`$${values.length - 1}`, `$${values.length}`];
      conditions.push(
        `(name ILIKE ${pattern} OR venue ILIKE ${pattern} OR category::text ILIKE ${pattern} OR ${text}::text ILIKE '%' || category::text || '%')`,
      );
    }
    if (filters.name) add('name ILIKE ?', likePattern(filters.name));
    if (filters.venue) add('venue ILIKE ?', likePattern(filters.venue));
    if (filters.category) add('category = ?', filters.category);
    if (filters.startsFrom) add('starts_at >= ?', filters.startsFrom);
    if (filters.startsBefore) add('starts_at < ?', filters.startsBefore);
    if (filters.startsUntil) add('starts_at <= ?', filters.startsUntil);
    if (filters.minPriceCents !== undefined) add('ticket_price_cents >= ?', filters.minPriceCents);
    if (filters.maxPriceCents !== undefined) add('ticket_price_cents <= ?', filters.maxPriceCents);

    const { rows } = await pool.query<EventRow>(
      `SELECT * FROM events WHERE ${conditions.join(' AND ')} ORDER BY starts_at, code`,
      values,
    );
    return rows.map(toEvent);
  },

  async create(input: EventInput): Promise<Event> {
    const { rows } = await pool.query<EventRow>(
      `INSERT INTO events (code, name, venue, category, starts_at, ticket_price_cents, seats_available)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [input.code, input.name, input.venue, input.category, input.startsAt, input.ticketPriceCents, input.seatsAvailable],
    );
    return toEvent(rows[0]);
  },

  async replace(id: string, input: EventInput): Promise<Event | null> {
    const { rows } = await pool.query<EventRow>(
      `UPDATE events
       SET code = $2, name = $3, venue = $4, category = $5, starts_at = $6,
           ticket_price_cents = $7, seats_available = $8, updated_at = now()
       WHERE id = $1 RETURNING *`,
      [id, input.code, input.name, input.venue, input.category, input.startsAt, input.ticketPriceCents, input.seatsAvailable],
    );
    return rows[0] ? toEvent(rows[0]) : null;
  },

  /** Adds seats only if the event has not started. Returns null when nothing was updated. */
  async addSeatsIfNotStarted(id: string, seats: number): Promise<Event | null> {
    const { rows } = await pool.query<EventRow>(
      `UPDATE events SET seats_available = seats_available + $2, updated_at = now()
       WHERE id = $1 AND starts_at > now() RETURNING *`,
      [id, seats],
    );
    return rows[0] ? toEvent(rows[0]) : null;
  },
};
