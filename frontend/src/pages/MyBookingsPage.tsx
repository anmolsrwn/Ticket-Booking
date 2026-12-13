import { useCallback, useEffect, useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { cancelBooking, fetchMyBookings } from '../api/bookings';
import { errorMessage } from '../api/client';
import type { Booking } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { Alert } from '../components/Alert';
import { Modal } from '../components/Modal';
import { bookingReference } from '../lib/checkout';
import { eventPhoto } from '../lib/eventMedia';
import { formatDateTime, formatPrice, plural } from '../lib/format';

type State = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; bookings: Booking[] };

function statusLabel(booking: Booking): { text: string; style: string } {
  if (booking.status === 'cancelled') return { text: 'Cancelled', style: 'bg-white/10 text-neutral-300' };
  if (new Date(booking.event.startsAt).getTime() <= Date.now()) return { text: 'Event has started', style: 'bg-amber-500/15 text-amber-300' };
  return { text: 'Confirmed', style: 'bg-emerald-500/15 text-emerald-300' };
}

function BookingRow({ booking, onCancel }: { booking: Booking; onCancel(b: Booking): void }) {
  const headingId = useId();
  const label = statusLabel(booking);
  const faded = booking.status === 'cancelled';
  return (
    <article aria-labelledby={headingId} className={`surface flex flex-col overflow-hidden rounded-2xl sm:flex-row ${faded ? 'opacity-70' : ''}`}>
      <div
        aria-hidden="true"
        className="h-24 shrink-0 bg-cover bg-center sm:h-auto sm:w-40"
        style={{ backgroundImage: `url(${eventPhoto(booking.event, 400)})` }}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id={headingId} className="text-lg font-semibold">
              {booking.event.name}
            </h2>
            <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${label.style}`}>{label.text}</span>
          </div>
          <p className="text-sm text-neutral-400">
            {booking.event.venue} · <time dateTime={booking.event.startsAt}>{formatDateTime(booking.event.startsAt)}</time>
          </p>
          <p className="mt-1 text-sm">
            {plural(booking.tickets, 'ticket', 'tickets')} × {formatPrice(booking.unitPriceCents)} ={' '}
            <span className="font-semibold">{formatPrice(booking.totalPriceCents)}</span>
          </p>
          {booking.attendee && (
            <p className="mt-1 text-sm text-neutral-400">
              For {booking.attendee.name} · {booking.attendee.email} · {booking.attendee.phone}
            </p>
          )}
        </div>
        <div className="flex shrink-0 flex-col gap-3 border-t border-dashed border-white/15 pt-3 sm:items-end sm:border-t-0 sm:border-l sm:pt-0 sm:pl-5">
          <p className="text-xs text-neutral-500">
            Ref <span className="font-mono text-sm font-semibold text-white">{bookingReference(booking.id)}</span>
          </p>
          {booking.canCancel && (
            <button
              type="button"
              onClick={() => onCancel(booking)}
              className="w-full rounded-full border border-red-500/40 px-4 py-2 text-sm font-medium text-red-400 hover:bg-red-500/10 sm:w-auto"
            >
              Cancel booking
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

export function MyBookingsPage() {
  const { request } = useAuth();
  const [state, setState] = useState<State>({ status: 'loading' });
  const [reloads, setReloads] = useState(0);
  const [cancelling, setCancelling] = useState<Booking | null>(null);
  const [busy, setBusy] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    fetchMyBookings(request).then(
      (bookings) => current && setState({ status: 'ready', bookings }),
      (e) => current && setState({ status: 'error', message: errorMessage(e) }),
    );
    return () => {
      current = false;
    };
  }, [request, reloads]);

  const closeDialog = useCallback(() => {
    setCancelling(null);
    setCancelError(null);
  }, []);

  async function confirmCancel() {
    if (!cancelling) return;
    setBusy(true);
    setCancelError(null);
    try {
      const updated = await cancelBooking(request, cancelling.id);
      setState((s) => (s.status === 'ready' ? { ...s, bookings: s.bookings.map((b) => (b.id === updated.id ? updated : b)) } : s));
      setNotice(`Booking cancelled. ${plural(updated.tickets, 'ticket', 'tickets')} for ${updated.event.name} released.`);
      setCancelling(null);
    } catch (e) {
      setCancelError(errorMessage(e));
      setReloads((n) => n + 1);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-10">
      <h1 className="text-5xl font-semibold sm:text-6xl">My bookings</h1>
      {notice && <Alert tone="success">{notice}</Alert>}
      {state.status === 'loading' && <p className="text-neutral-500">Loading bookings…</p>}
      {state.status === 'error' && (
        <div className="space-y-2">
          <Alert>{state.message}</Alert>
          <button type="button" onClick={() => setReloads((n) => n + 1)} className="rounded-lg border border-white/15 px-3 py-1 text-sm hover:bg-white/10">
            Try again
          </button>
        </div>
      )}
      {state.status === 'ready' &&
        (state.bookings.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/10 bg-white/[0.02] p-8 text-center text-neutral-500">
            <p>No bookings yet.</p>
            <Link to="/" className="mt-2 inline-block text-white underline">
              Browse events
            </Link>
          </div>
        ) : (
          <ul className="space-y-3">
            {state.bookings.map((b) => (
              <li key={b.id}>
                <BookingRow booking={b} onCancel={setCancelling} />
              </li>
            ))}
          </ul>
        ))}
      {cancelling && (
        <Modal title="Cancel this booking?" onClose={closeDialog}>
          <div className="mt-3 space-y-4">
            {cancelError && <Alert>{cancelError}</Alert>}
            <p className="text-sm text-neutral-300">
              {plural(cancelling.tickets, 'ticket', 'tickets')} for {cancelling.event.name} will be released and you will not be charged{' '}
              {formatPrice(cancelling.totalPriceCents)}.
            </p>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" onClick={closeDialog} className="rounded-lg border border-white/15 px-4 py-2 text-sm hover:bg-white/10">
                Keep booking
              </button>
              <button
                type="button"
                onClick={confirmCancel}
                disabled={busy}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
              >
                {busy ? 'Cancelling…' : 'Yes, cancel'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </section>
  );
}
