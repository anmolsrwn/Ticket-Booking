import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { fetchMyBookings } from '../api/bookings';
import { errorMessage } from '../api/client';
import type { Booking } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { Alert } from '../components/Alert';
import { bookingReference } from '../lib/checkout';
import { eventPhoto } from '../lib/eventMedia';
import { formatDateTime, formatPrice, plural } from '../lib/format';

type State = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; booking: Booking | null };

/** Shown right after checkout. Also works on reload, by finding the booking in My bookings. */
export function ConfirmationPage() {
  const { id = '' } = useParams();
  const { request } = useAuth();
  const passed = (useLocation().state as { booking?: Booking } | null)?.booking;
  const [state, setState] = useState<State>(passed?.id === id ? { status: 'ready', booking: passed } : { status: 'loading' });

  useEffect(() => {
    if (state.status !== 'loading') return;
    let current = true;
    fetchMyBookings(request).then(
      (bookings) => current && setState({ status: 'ready', booking: bookings.find((b) => b.id === id) ?? null }),
      (e) => current && setState({ status: 'error', message: errorMessage(e) }),
    );
    return () => {
      current = false;
    };
  }, [request, id, state.status]);

  if (state.status === 'loading') return <div aria-label="Loading booking" className="surface mx-auto h-96 max-w-2xl animate-pulse rounded-3xl" />;
  if (state.status === 'error') return <Alert>{state.message}</Alert>;
  if (!state.booking) {
    return (
      <div className="space-y-4">
        <h1 className="text-4xl font-semibold">Booking not found</h1>
        <Link to="/bookings" className="inline-block text-sm font-medium text-neutral-400 hover:text-white">
          ← My bookings
        </Link>
      </div>
    );
  }

  const { booking } = state;
  return (
    <section aria-labelledby="confirmed-title" className="mx-auto max-w-2xl space-y-8">
      <div className="text-center">
        <span aria-hidden="true" className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-emerald-400 text-2xl font-bold text-black">
          ✓
        </span>
        <h1 id="confirmed-title" className="mt-5 text-4xl font-semibold sm:text-5xl">
          You&apos;re going!
        </h1>
        <p className="mt-3 text-neutral-400">
          Your booking is confirmed. Show your booking reference at the venue.
        </p>
      </div>

      <div className="surface overflow-hidden rounded-3xl">
        <div className="h-36 bg-cover bg-center opacity-80" style={{ backgroundImage: `url(${eventPhoto(booking.event, 1000)})` }} />
        <div className="space-y-6 p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xl font-semibold">{booking.event.name}</p>
              <p className="text-sm text-neutral-400">
                {booking.event.venue} · <time dateTime={booking.event.startsAt}>{formatDateTime(booking.event.startsAt)}</time>
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-neutral-500">Booking reference</p>
              <p className="font-mono text-lg font-semibold">{bookingReference(booking.id)}</p>
            </div>
          </div>
          <dl className="grid gap-4 border-t border-dashed border-white/15 pt-6 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-neutral-500">Tickets</dt>
              <dd className="mt-0.5 font-medium">{plural(booking.tickets, 'ticket', 'tickets')}</dd>
            </div>
            <div>
              <dt className="text-neutral-500">Total</dt>
              <dd className="mt-0.5 font-medium">{formatPrice(booking.totalPriceCents)}</dd>
            </div>
            {booking.attendee && (
              <div>
                <dt className="text-neutral-500">Attendee</dt>
                <dd className="mt-0.5 font-medium">{booking.attendee.name}</dd>
              </div>
            )}
          </dl>
        </div>
      </div>

      <div className="flex flex-col justify-center gap-2 sm:flex-row">
        <Link to="/bookings" className="rounded-full bg-white px-6 py-2.5 text-center text-sm font-medium text-black hover:bg-white/85">
          View my bookings
        </Link>
        <Link to="/" className="rounded-full bg-white/10 px-6 py-2.5 text-center text-sm font-medium hover:bg-white/15">
          Browse more events
        </Link>
      </div>
    </section>
  );
}
