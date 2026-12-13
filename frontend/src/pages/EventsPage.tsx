import { useCallback, useEffect, useState } from 'react';
import { fetchEvents, type EventSearch } from '../api/events';
import { errorMessage } from '../api/client';
import type { Event } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { Alert } from '../components/Alert';
import { BookingModal } from '../components/BookingModal';
import { EventCard } from '../components/EventCard';
import { SearchForm } from '../components/SearchForm';

type State = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; events: Event[] };

/** Upcoming events with search. */
export function EventsPage() {
  const { request } = useAuth();
  const [search, setSearch] = useState<EventSearch | null>(null);
  const [state, setState] = useState<State>({ status: 'loading' });
  const [booking, setBooking] = useState<Event | null>(null);
  const closeBooking = useCallback(() => setBooking(null), []);

  // Bumped to fetch the list again (retry, or after a booking changes seats).
  const [reloads, setReloads] = useState(0);
  const reload = useCallback(() => setReloads((n) => n + 1), []);

  useEffect(() => {
    let current = true;
    setState((s) => (s.status === 'ready' ? s : { status: 'loading' }));
    fetchEvents(request, search).then(
      (events) => current && setState({ status: 'ready', events }),
      (e) => current && setState({ status: 'error', message: errorMessage(e) }),
    );
    return () => {
      current = false;
    };
  }, [request, search, reloads]);

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Upcoming events</h1>
        <p className="text-slate-600">Find something worth an encore.</p>
      </div>
      <SearchForm onSearch={setSearch} onClear={() => setSearch(null)} />
      {state.status === 'loading' && <p className="text-slate-500">Loading events…</p>}
      {state.status === 'error' && (
        <div className="space-y-2">
          <Alert>{state.message}</Alert>
          <button type="button" onClick={reload} className="rounded-md border border-slate-300 px-3 py-1 text-sm hover:bg-slate-50">
            Try again
          </button>
        </div>
      )}
      {state.status === 'ready' &&
        (state.events.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-slate-500">
            {search ? 'No events match your search.' : 'No upcoming events right now.'}
          </p>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {state.events.map((event) => (
              <li key={event.id}>
                <EventCard event={event} onBook={setBooking} />
              </li>
            ))}
          </ul>
        ))}
      {booking && <BookingModal event={booking} onClose={closeBooking} onSeatsChanged={reload} />}
    </section>
  );
}
