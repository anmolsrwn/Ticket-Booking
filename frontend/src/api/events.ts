import type { Category, Event } from './types';

export interface EventSearch {
  name?: string;
  venue?: string;
  category?: Category;
  from?: string;
  to?: string;
  minPrice?: number;
  maxPrice?: number;
}

type Request = <T>(path: string, options?: { query?: Record<string, string | undefined> }) => Promise<T>;

/** Upcoming events, or a search when any filter is given. */
export async function fetchEvents(request: Request, search: EventSearch | null): Promise<Event[]> {
  if (!search) return (await request<{ events: Event[] }>('/api/events')).events;
  const query: Record<string, string | undefined> = {
    ...search,
    minPrice: search.minPrice?.toString(),
    maxPrice: search.maxPrice?.toString(),
  };
  return (await request<{ events: Event[] }>('/api/events/search', { query })).events;
}
