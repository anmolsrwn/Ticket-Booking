import { useCallback, useEffect, useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { cancelBooking, fetchMyBookings } from '../api/bookings';
import { errorMessage } from '../api/client';
import type { Booking } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { Alert } from '../components/Alert';
import { Modal } from '../components/Modal';
import { formatDateTime, formatPrice, plural } from '../lib/format';

type State = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; bookings: Booking[] };

function statusLabel(booking: Booking): { text: string; style: string } {
  if (booking.status === 'cancelled') return { text: 'Cancelled', style: 'bg-slate-200 text-slate-700' };
  if (new Date(booking.event.startsAt).getTime() <= Date.now()) return { text: 'Event has started', style: 'bg-amber-100 text-amber-800' };
  return { text: 'Confirmed', style: 'bg-green-100 text-green-800' };
}

function BookingRow({ booking, onCancel }: { booking: Booking; onCancel(b: Booking): void }) {
  const headingId = useId();
  const label = statusLabel(booking);
  return (
    <article aria-labelledby={headingId} className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h2 id={headingId} className="text-lg font-semibold">
            {booking.event.name}
          </h2>
          <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${label.style}`}>{label.text}</span>
        </div>
        <p className="text-sm text-slate-600">
          {booking.event.venue} · <time dateTime={booking.event.startsAt}>{formatDateTime(booking.event.startsAt)}</time>
        </p>
        <p className="mt-1 text-sm">
          {plural(booking.tickets, 'ticket', 'tickets')} × {formatPrice(booking.unitPriceCents)} ={' '}
          <span className="font-semibold">{formatPrice(booking.totalPriceCents)}</span>
        </p>
      </div>
      {booking.canCancel && (
        <button
          type="button"
          onClick={() => onCancel(booking)}
          className="w-full shrink-0 rounded-md border border-red-300 px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50 sm:w-auto"
        >
          Cancel booking
        </button>
      )}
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
    <section className="space-y-6">
      <h1 className="text-3xl font-bold tracking-tight">My bookings</h1>
      {notice && <Alert tone="success">{notice}</Alert>}
      {state.status === 'loading' && <p className="text-slate-500">Loading bookings…</p>}
      {state.status === 'error' && (
        <div className="space-y-2">
          <Alert>{state.message}</Alert>
          <button type="button" onClick={() => setReloads((n) => n + 1)} className="rounded-md border border-slate-300 px-3 py-1 text-sm hover:bg-slate-50">
            Try again
          </button>
        </div>
      )}
      {state.status === 'ready' &&
        (state.bookings.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-slate-500">
            <p>No bookings yet.</p>
            <Link to="/" className="mt-2 inline-block text-indigo-600 underline">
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
            <p className="text-sm text-slate-700">
              {plural(cancelling.tickets, 'ticket', 'tickets')} for {cancelling.event.name} will be released and you will not be charged{' '}
              {formatPrice(cancelling.totalPriceCents)}.
            </p>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" onClick={closeDialog} className="rounded-md border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50">
                Keep booking
              </button>
              <button
                type="button"
                onClick={confirmCancel}
                disabled={busy}
                className="rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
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
