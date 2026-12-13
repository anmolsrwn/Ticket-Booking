import type { Event } from '../events/types';

export type BookingStatus = 'confirmed' | 'cancelled';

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
  event: Pick<Event, 'id' | 'code' | 'name' | 'venue' | 'category' | 'startsAt'>;
}
