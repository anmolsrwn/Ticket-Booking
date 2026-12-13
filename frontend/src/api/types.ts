// Shapes from docs/api-contract.md. Money is always integer cents.

export type Role = 'user' | 'admin';
export type Category = 'concert' | 'conference' | 'sports' | 'theatre';
export type BookingStatus = 'confirmed' | 'cancelled';

export const CATEGORIES: Category[] = ['concert', 'conference', 'sports', 'theatre'];

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
}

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

/** Who the tickets are for, asked for before a booking is confirmed. */
export interface Attendee {
  name: string;
  email: string;
  phone: string;
}

export interface Booking {
  id: string;
  tickets: number;
  unitPriceCents: number;
  totalPriceCents: number;
  status: BookingStatus;
  bookedAt: string;
  cancelledAt: string | null;
  canCancel: boolean;
  /** Null for bookings made before details were asked for. */
  attendee: Attendee | null;
  event: Pick<Event, 'id' | 'code' | 'name' | 'venue' | 'category' | 'startsAt'>;
}

export interface Session {
  user: User;
  token: string;
}
