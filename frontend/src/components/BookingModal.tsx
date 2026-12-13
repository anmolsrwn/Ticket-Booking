import { useEffect, useId, useState, type FormEvent } from 'react';
import { bookEvent } from '../api/bookings';
import { errorMessage } from '../api/client';
import type { Booking, Event } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { formatDateTime, formatPrice, plural } from '../lib/format';
import { Alert } from './Alert';

interface BookingModalProps {
  event: Event;
  onClose(): void;
  /** Called after any booking attempt reaches the server, so seat counts can be refreshed. */
  onSeatsChanged(): void;
}

/** Returns why the typed ticket count cannot be booked, or null when it can. */
export function ticketError(input: string, seatsAvailable: number): string | null {
  if (!/^\d+$/.test(input.trim()) || Number(input) < 1) return 'Choose a whole number of tickets, at least 1';
  if (Number(input) > seatsAvailable) return `Only ${plural(seatsAvailable, 'seat', 'seats')} left`;
  return null;
}

export function BookingModal({ event, onClose, onSeatsChanged }: BookingModalProps) {
  const { request } = useAuth();
  const titleId = useId();
  const inputId = useId();
  const [tickets, setTickets] = useState('1');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [booking, setBooking] = useState<Booking | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const invalid = ticketError(tickets, event.seatsAvailable);
  const count = invalid ? 0 : Number(tickets);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (invalid || busy) return;
    setBusy(true);
    setError(null);
    try {
      setBooking(await bookEvent(request, event.id, count));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
      onSeatsChanged();
    }
  }

  return (
    <div className="fixed inset-0 z-10 flex items-center justify-center bg-slate-900/50 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id={titleId} className="text-xl font-bold">
          Book {event.name}
        </h2>
        <p className="text-sm text-slate-600">
          {event.venue} · <time dateTime={event.startsAt}>{formatDateTime(event.startsAt)}</time>
        </p>

        {booking ? (
          <div className="mt-4 space-y-4">
            <Alert tone="success">
              Booked {plural(booking.tickets, 'ticket', 'tickets')} for {booking.event.name}. Total paid{' '}
              {formatPrice(booking.totalPriceCents)}.
            </Alert>
            <button type="button" onClick={onClose} className="w-full rounded-md bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-indigo-700">
              Done
            </button>
          </div>
        ) : (
          <form noValidate onSubmit={submit} className="mt-4 space-y-4">
            {error && <Alert>{error}</Alert>}
            <p className="flex justify-between text-sm">
              <span>{formatPrice(event.ticketPriceCents)} each</span>
              <span className="text-slate-600">{plural(event.seatsAvailable, 'seat', 'seats')} left</span>
            </p>
            <div>
              <label htmlFor={inputId} className="mb-1 block text-sm font-medium text-slate-700">
                Tickets
              </label>
              <input
                id={inputId}
                type="number"
                min={1}
                max={event.seatsAvailable}
                step={1}
                autoFocus
                value={tickets}
                aria-invalid={invalid ? true : undefined}
                aria-describedby={invalid ? `${inputId}-error` : undefined}
                onChange={(e) => setTickets(e.target.value)}
                className="w-28 rounded-md border border-slate-300 px-3 py-2 text-sm aria-invalid:border-red-500"
              />
              {invalid && (
                <p id={`${inputId}-error`} className="mt-1 text-sm text-red-600">
                  {invalid}
                </p>
              )}
            </div>
            <p className="flex justify-between border-t border-slate-200 pt-3 font-semibold">
              <span>Total</span>
              <span data-testid="booking-total">{formatPrice(event.ticketPriceCents * count)}</span>
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={onClose} className="rounded-md border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50">
                Cancel
              </button>
              <button
                type="submit"
                disabled={Boolean(invalid) || busy}
                className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {busy ? 'Booking…' : 'Confirm booking'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
