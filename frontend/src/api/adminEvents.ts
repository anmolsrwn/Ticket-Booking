import type { AuthedRequest } from './client';
import type { Event } from './types';

/** Body for creating or fully replacing an event. */
export type EventInput = Pick<Event, 'code' | 'name' | 'venue' | 'category' | 'startsAt' | 'ticketPriceCents' | 'seatsAvailable'>;

export async function createEvent(request: AuthedRequest, input: EventInput): Promise<Event> {
  return (await request<{ event: Event }>('/api/events', { method: 'POST', body: input })).event;
}

export async function updateEvent(request: AuthedRequest, id: string, input: EventInput): Promise<Event> {
  return (await request<{ event: Event }>(`/api/events/${encodeURIComponent(id)}`, { method: 'PUT', body: input })).event;
}

export async function deleteEvent(request: AuthedRequest, id: string): Promise<void> {
  await request(`/api/events/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function addSeats(request: AuthedRequest, id: string, seats: number): Promise<Event> {
  return (await request<{ event: Event }>(`/api/events/${encodeURIComponent(id)}/add-seats`, { method: 'POST', body: { seats } })).event;
}
