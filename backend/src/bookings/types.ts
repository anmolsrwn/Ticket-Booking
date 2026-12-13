import type { Event } from '../events/types';

export type BookingStatus = 'confirmed' | 'cancelled';

/** Who the tickets are for, as given at checkout. */
export interface Attendee {
  name: string;
  email: string;
  phone: string;
}

/** A booking as returned by the API (see docs/api-contract.md). */
export interface Booking {
  id: string;
  tickets: number;
  unitPriceCents: number;
  totalPriceCents: number;
  status: BookingStatus;
  bookedAt: string;
  cancelledAt: string | null;
  /** True while the booking is confirmed and its event has not started. */
  canCancel: boolean;
  /** Contact details given at checkout; null for bookings made without them. */
  attendee: Attendee | null;
  event: Pick<Event, 'id' | 'code' | 'name' | 'venue' | 'category' | 'startsAt'>;
}
