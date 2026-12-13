export const CATEGORIES = ['concert', 'conference', 'sports', 'theatre'] as const;
export type Category = (typeof CATEGORIES)[number];

/** An event as returned by the API (see docs/api-contract.md). */
export interface Event {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: Category;
  startsAt: string;
  ticketPriceCents: number;
  seatsAvailable: number;
  createdAt: string;
  updatedAt: string;
}

/** Fields an admin sends to create or fully replace an event. */
export interface EventInput {
  code: string;
  name: string;
  venue: string;
  category: Category;
  startsAt: string;
  ticketPriceCents: number;
  seatsAvailable: number;
}

/** Search filters after validation. Every filter is optional. */
export interface EventFilters {
  /** Free text matched against the name, the venue or the category. */
  text?: string;
  name?: string;
  venue?: string;
  category?: Category;
  startsFrom?: Date; // inclusive
  startsBefore?: Date; // exclusive
  startsUntil?: Date; // inclusive
  minPriceCents?: number;
  maxPriceCents?: number;
}
