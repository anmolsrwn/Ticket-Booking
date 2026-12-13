import type { AuthedRequest } from './client';
import type { Booking } from './types';

export async function bookEvent(request: AuthedRequest, eventId: string, tickets: number): Promise<Booking> {
  const path = `/api/events/${encodeURIComponent(eventId)}/book`;
  return (await request<{ booking: Booking }>(path, { method: 'POST', body: { tickets } })).booking;
}
