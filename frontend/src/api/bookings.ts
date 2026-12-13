import type { AuthedRequest } from './client';
import type { Booking } from './types';

export async function bookEvent(request: AuthedRequest, eventId: string, tickets: number): Promise<Booking> {
  const path = `/api/events/${encodeURIComponent(eventId)}/book`;
  return (await request<{ booking: Booking }>(path, { method: 'POST', body: { tickets } })).booking;
}

export async function fetchMyBookings(request: AuthedRequest): Promise<Booking[]> {
  return (await request<{ bookings: Booking[] }>('/api/bookings/me')).bookings;
}

export async function cancelBooking(request: AuthedRequest, bookingId: string): Promise<Booking> {
  const path = `/api/bookings/${encodeURIComponent(bookingId)}/cancel`;
  return (await request<{ booking: Booking }>(path, { method: 'POST' })).booking;
}
