import type { AuthedRequest } from './client';
import type { Category, Event } from './types';

export interface EventSearch {
  /** One search box: matched against the name, venue or type. */
  q?: string;
  name?: string;
  venue?: string;
  category?: Category;
  from?: string;
  to?: string;
  minPrice?: number;
  maxPrice?: number;
}

/** Upcoming events, or a search when any filter is given. */
export async function fetchEvents(request: AuthedRequest, search: EventSearch | null): Promise<Event[]> {
  if (!search) return (await request<{ events: Event[] }>('/api/events')).events;
  const query: Record<string, string | undefined> = {
    ...search,
    minPrice: search.minPrice?.toString(),
    maxPrice: search.maxPrice?.toString(),
  };
  return (await request<{ events: Event[] }>('/api/events/search', { query })).events;
}

/** One event by id, upcoming or not. */
export async function fetchEvent(request: AuthedRequest, id: string): Promise<Event> {
  return (await request<{ event: Event }>(`/api/events/${encodeURIComponent(id)}`)).event;
}
