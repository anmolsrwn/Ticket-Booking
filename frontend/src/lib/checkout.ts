import type { Attendee } from '../api/types';
import { plural } from './format';

/** Returns why the typed ticket count cannot be booked, or null when it can. */
export function ticketError(input: string, seatsAvailable: number): string | null {
  if (!/^\d+$/.test(input.trim()) || Number(input) < 1) return 'Choose a whole number of tickets, at least 1';
  if (Number(input) > seatsAvailable) return `Only ${plural(seatsAvailable, 'seat', 'seats')} left`;
  return null;
}

export type AttendeeErrors = Partial<Record<keyof Attendee, string>>;

/** Checks the attendee details the same way the server does. */
export function attendeeErrors(attendee: Attendee): AttendeeErrors {
  const errors: AttendeeErrors = {};
  if (!attendee.name.trim()) errors.name = 'Enter the attendee name';
  else if (attendee.name.trim().length > 100) errors.name = 'Name must be at most 100 characters';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(attendee.email.trim())) errors.email = 'Enter a valid email';
  const phone = attendee.phone.trim();
  const digits = phone.replace(/\D/g, '').length;
  if (!/^\+?[0-9\s()-]+$/.test(phone)) errors.phone = 'Enter a phone number using digits, spaces, +, - and brackets';
  else if (digits < 7 || digits > 15) errors.phone = 'Phone must have 7 to 15 digits';
  return errors;
}

/** A short, readable booking reference made from the booking id, e.g. "ENC-1A2B3C4D". */
export function bookingReference(id: string): string {
  return `ENC-${id.replace(/-/g, '').slice(0, 8).toUpperCase()}`;
}
