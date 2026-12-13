import { useEffect, useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ApiError, errorMessage } from '../api/client';
import { fetchEvent } from '../api/events';
import type { Event } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { Alert } from '../components/Alert';
import { bookability } from '../lib/bookability';
import { CATEGORY_ABOUT, CATEGORY_TITLES, eventPhoto } from '../lib/eventMedia';
import { formatDateTime, formatPrice, plural } from '../lib/format';

type State = { status: 'loading' } | { status: 'error'; message: string; notFound: boolean } | { status: 'ready'; event: Event };

/** Loads one event for the event and checkout pages. */
export function useEvent(id: string) {
  const { request } = useAuth();
  const [state, setState] = useState<State>({ status: 'loading' });
  useEffect(() => {
    let current = true;
    setState({ status: 'loading' });
    fetchEvent(request, id).then(
      (event) => current && setState({ status: 'ready', event }),
      (e) => current && setState({ status: 'error', message: errorMessage(e), notFound: e instanceof ApiError && e.status === 404 }),
    );
    return () => {
      current = false;
    };
  }, [request, id]);
  return state;
}

/** Shown while an event page loads, or when it can't. */
export function EventStatus({ state }: { state: Exclude<State, { status: 'ready' }> }) {
  if (state.status === 'loading') return <div aria-label="Loading event" className="surface h-72 animate-pulse rounded-3xl" />;
  return (
    <div className="space-y-4">
      {state.notFound ? <h1 className="text-4xl font-semibold">Event not found</h1> : <Alert>{state.message}</Alert>}
      <Link to="/events" className="inline-block text-sm font-medium text-neutral-400 hover:text-white">
        ← Back to all events
      </Link>
    </div>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="surface rounded-2xl p-4">
      <dt className="text-xs font-medium text-neutral-500">{label}</dt>
      <dd className="mt-1 font-medium">{children}</dd>
    </div>
  );
}

/** Everything about one event, with the way into checkout. */
export function EventDetailPage() {
  const { id = '' } = useParams();
  const state = useEvent(id);
  if (state.status !== 'ready') return <EventStatus state={state} />;

  const { event } = state;
  const status = bookability(event);
  const soldOut = event.seatsAvailable === 0;
  const fewLeft = !soldOut && event.seatsAvailable <= 10;

  return (
    <article aria-labelledby="event-title" className="space-y-10">
      <Link to={`/category/${event.category}`} className="inline-block text-sm font-medium text-neutral-400 hover:text-white">
        ← {CATEGORY_TITLES[event.category]}
      </Link>

      <div className="relative isolate overflow-hidden rounded-3xl border border-white/10">
        <span
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-cover bg-center opacity-60"
          style={{ backgroundImage: `url(${eventPhoto(event, 1600)})` }}
        />
        <span aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-black via-black/50 to-transparent" />
        <div className="flex min-h-72 flex-col justify-end p-6 sm:min-h-96 sm:p-10">
          <p className="text-sm font-medium tracking-wide text-neutral-300 uppercase">{event.category}</p>
          <h1 id="event-title" className="mt-2 text-4xl font-semibold sm:text-6xl">
            {event.name}
          </h1>
          <p className="mt-3 text-lg text-neutral-300">
            {event.venue} · <time dateTime={event.startsAt}>{formatDateTime(event.startsAt)}</time>
          </p>
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-8">
          <dl className="grid gap-3 sm:grid-cols-2">
            <Fact label="Date and time">{formatDateTime(event.startsAt)}</Fact>
            <Fact label="Venue">{event.venue}</Fact>
            <Fact label="Ticket price">{formatPrice(event.ticketPriceCents)} per ticket</Fact>
            <Fact label="Event code">
              <span className="font-mono">{event.code}</span>
            </Fact>
          </dl>
          <section aria-labelledby="about-title" className="space-y-3">
            <h2 id="about-title" className="text-2xl font-semibold">
              About this event
            </h2>
            <p className="max-w-2xl text-neutral-400">{CATEGORY_ABOUT[event.category]}</p>
          </section>
          <section aria-labelledby="good-to-know" className="space-y-3">
            <h2 id="good-to-know" className="text-2xl font-semibold">
              Good to know
            </h2>
            <ul className="max-w-2xl list-disc space-y-1 pl-5 text-neutral-400">
              <li>Show your booking reference at the venue. You can find it in My bookings.</li>
              <li>You can cancel from My bookings any time before the event starts, and the seats go back on sale.</li>
              <li>Prices are per ticket and shown in Indian rupees (₹).</li>
            </ul>
          </section>
        </div>

        <aside aria-label="Tickets" className="surface h-fit space-y-4 rounded-3xl p-6 lg:sticky lg:top-24">
          <p className="text-sm text-neutral-400">From</p>
          <p className="-mt-3 text-4xl font-semibold tracking-tight">{formatPrice(event.ticketPriceCents)}</p>
          <p className={`text-sm ${soldOut ? 'font-semibold text-red-400' : fewLeft ? 'font-semibold text-amber-300' : 'text-neutral-400'}`}>
            {soldOut ? 'Sold out' : fewLeft ? `Only ${plural(event.seatsAvailable, 'seat', 'seats')} left` : `${plural(event.seatsAvailable, 'seat', 'seats')} left`}
          </p>
          {status.canBook ? (
            <Link to={`/events/${event.id}/checkout`} className="block rounded-full bg-white px-5 py-3 text-center font-medium text-black hover:bg-white/85">
              Get tickets
            </Link>
          ) : (
            <p className="rounded-full bg-neutral-800 px-5 py-3 text-center font-medium text-neutral-400">
              {status.reason === 'started' ? 'This event has already started' : 'Sold out'}
            </p>
          )}
          <p className="text-xs text-neutral-500">Free cancellation until the event starts.</p>
        </aside>
      </div>
    </article>
  );
}
