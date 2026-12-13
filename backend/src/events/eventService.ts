import { withTransaction } from '../db/transaction';
import { ApiError } from '../http/errors';
import { assertUuid } from '../http/ids';
import { validate } from '../http/validate';
import { eventAlreadyStarted, eventNotFound } from './eventErrors';
import { eventRepository, isDuplicateCode } from './eventRepository';
import { addSeatsSchema, eventInputSchema, searchQuerySchema } from './eventSchemas';
import type { Event } from './types';

const codeTaken = () => new ApiError(409, 'EVENT_CODE_TAKEN', 'Another event already uses this code');

/** Turns a duplicate-code database error into the contract's 409. */
async function guardCode<T>(write: () => Promise<T>): Promise<T> {
  try {
    return await write();
  } catch (error) {
    if (isDuplicateCode(error)) throw codeTaken();
    throw error;
  }
}

export function listUpcoming(): Promise<Event[]> {
  return eventRepository.findUpcoming();
}

export function search(query: unknown): Promise<Event[]> {
  return eventRepository.findUpcoming(validate(searchQuerySchema, query, 'Invalid search parameters'));
}

/** One event by id, upcoming or not. */
export async function getEvent(id: string): Promise<Event> {
  assertUuid(id, eventNotFound);
  const event = await eventRepository.findById(id);
  if (!event) throw eventNotFound();
  return event;
}

export function createEvent(body: unknown): Promise<Event> {
  const input = validate(eventInputSchema, body, 'Invalid event');
  return guardCode(() => eventRepository.create(input));
}

export async function replaceEvent(id: string, body: unknown): Promise<Event> {
  assertUuid(id, eventNotFound);
  const input = validate(eventInputSchema, body, 'Invalid event');
  const event = await guardCode(() => eventRepository.replace(id, input));
  if (!event) throw eventNotFound();
  return event;
}

/**
 * Deletes an event unless it has confirmed bookings. The event row is locked
 * first, so a booking cannot be made between the check and the delete.
 */
export async function deleteEvent(id: string): Promise<void> {
  assertUuid(id, eventNotFound);
  await withTransaction(async (client) => {
    const locked = await client.query('SELECT id FROM events WHERE id = $1 FOR UPDATE', [id]);
    if (locked.rowCount === 0) throw eventNotFound();

    const confirmed = await client.query(
      "SELECT 1 FROM bookings WHERE event_id = $1 AND status = 'confirmed' LIMIT 1",
      [id],
    );
    if (confirmed.rowCount) {
      throw new ApiError(409, 'EVENT_HAS_BOOKINGS', 'This event has confirmed bookings and cannot be deleted');
    }

    await client.query('DELETE FROM events WHERE id = $1', [id]);
  });
}

export async function addSeats(id: string, body: unknown): Promise<Event> {
  assertUuid(id, eventNotFound);
  const { seats } = validate(addSeatsSchema, body, 'Invalid number of seats');
  const event = await eventRepository.addSeatsIfNotStarted(id, seats);
  if (event) return event;

  if (!(await eventRepository.findById(id))) throw eventNotFound();
  throw eventAlreadyStarted();
}
