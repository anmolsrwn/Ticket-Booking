import type { Booking } from './types';

type Request = <T>(path: string, options?: { method?: 'POST'; body?: unknown }) => Promise<T>;

export async function bookEvent(request: Request, eventId: string, tickets: number): Promise<Booking> {
  const path = `/api/events/${encodeURIComponent(eventId)}/book`;
  return (await request<{ booking: Booking }>(path, { method: 'POST', body: { tickets } })).booking;
}
