import type { Event } from '../api/types';

export type Bookability = { canBook: true } | { canBook: false; reason: 'started' | 'sold-out' };

/** Whether tickets can still be bought, matching the server's checks (start time first, then seats). */
export function bookability(event: Event, now: number = Date.now()): Bookability {
  if (new Date(event.startsAt).getTime() <= now) return { canBook: false, reason: 'started' };
  if (event.seatsAvailable <= 0) return { canBook: false, reason: 'sold-out' };
  return { canBook: true };
}
