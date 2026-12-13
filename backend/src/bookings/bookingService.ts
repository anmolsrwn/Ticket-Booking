import { z } from 'zod';
import { withTransaction } from '../db/transaction';
import { eventRepository } from '../events/eventRepository';
import { ApiError } from '../http/errors';
import { isUuid } from '../http/ids';
import { validate } from '../http/validate';
import { bookingRepository } from './bookingRepository';
import type { Booking } from './types';

const bookSchema = z.object({
  tickets: z
    .number({ error: 'Tickets must be a whole number of at least 1' })
    .int('Tickets must be a whole number of at least 1')
    .min(1, 'Tickets must be a whole number of at least 1'),
});

const eventNotFound = () => new ApiError(404, 'EVENT_NOT_FOUND', 'Event not found');
const bookingNotFound = () => new ApiError(404, 'BOOKING_NOT_FOUND', 'Booking not found');
const eventStarted = () => new ApiError(409, 'EVENT_ALREADY_STARTED', 'This event has already started');

/**
 * Books tickets in one transaction. The seat update only succeeds when the
 * event has not started and has enough seats, so concurrent requests can't
 * oversell. The ticket price is copied onto the booking at this moment.
 */
export async function bookTickets(userId: string, eventId: string, body: unknown): Promise<Booking> {
  const { tickets } = validate(bookSchema, body, 'Tickets must be a whole number of at least 1');
  if (!isUuid(eventId)) throw eventNotFound();

  return withTransaction(async (db) => {
    const unitPriceCents = await bookingRepository.takeSeats(db, eventId, tickets);
    if (unitPriceCents === null) {
      const event = await eventRepository.findById(eventId, db);
      if (!event) throw eventNotFound();
      if (new Date(event.startsAt).getTime() <= Date.now()) throw eventStarted();
      throw new ApiError(
        409,
        'INSUFFICIENT_SEATS',
        `Only ${event.seatsAvailable} seat(s) left for this event`,
      );
    }

    const bookingId = await bookingRepository.insert(db, { userId, eventId, tickets, unitPriceCents });
    return (await bookingRepository.findById(bookingId, db))!;
  });
}

export function listForUser(userId: string): Promise<Booking[]> {
  return bookingRepository.findByUser(userId);
}

/**
 * Cancels a booking for its owner only, before the event starts, and returns
 * its tickets to the event. The booking row is locked so it can't be
 * cancelled (and its seats returned) twice.
 */
export async function cancelBooking(userId: string, bookingId: string): Promise<Booking> {
  if (!isUuid(bookingId)) throw bookingNotFound();

  return withTransaction(async (db) => {
    const booking = await bookingRepository.lockForCancellation(db, bookingId);
    if (!booking) throw bookingNotFound();
    if (booking.userId !== userId) {
      throw new ApiError(403, 'NOT_BOOKING_OWNER', 'Only the person who made this booking can cancel it');
    }
    if (booking.status === 'cancelled') {
      throw new ApiError(409, 'BOOKING_ALREADY_CANCELLED', 'This booking is already cancelled');
    }
    if (booking.eventStarted) throw eventStarted();

    await bookingRepository.markCancelled(db, bookingId);
    await bookingRepository.returnSeats(db, booking.eventId, booking.tickets);
    return (await bookingRepository.findById(bookingId, db))!;
  });
}
