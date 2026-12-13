import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { fetchEvents, type EventSearch } from '../api/events';
import { errorMessage } from '../api/client';
import { CATEGORIES, type Category, type Event } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { Alert } from '../components/Alert';
import { CategoryTiles } from '../components/CategoryTiles';
import { EventCard } from '../components/EventCard';
import { SearchForm } from '../components/SearchForm';
import { CATEGORY_BLURBS, CATEGORY_TITLES, categoryPhoto } from '../lib/eventMedia';

type State = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; events: Event[] };

/**
 * Three pages share this component:
 * - `/` (front page): search bar and type boxes, no events. Searching opens `/events`.
 * - `/events`: every upcoming event, or the matches for a search.
 * - `/category/:category` (with `category`): a page of its own for one type of event.
 */
export function EventsPage({ showAll = false, category = null }: { showAll?: boolean; category?: Category | null }) {
  const { request } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const fromFrontPage = (location.state as { search?: EventSearch } | null)?.search ?? null;
  const [search, setSearch] = useState<EventSearch | null>(category ? { category } : fromFrontPage);

  const clearSearch = useCallback(() => setSearch(category ? { category } : null), [category]);

  // On the front page a search opens the events page with the results.
  const runSearch = useCallback(
    (next: EventSearch) => (showAll ? setSearch(category ? { ...next, category } : next) : navigate('/events', { state: { search: next } })),
    [showAll, category, navigate],
  );
  const [state, setState] = useState<State>({ status: 'loading' });

  // Bumped to fetch the list again after an error.
  const [reloads, setReloads] = useState(0);
  const reload = useCallback(() => setReloads((n) => n + 1), []);

  const listing = showAll || category !== null;

  useEffect(() => {
    if (!listing) return;
    let current = true;
    setState((s) => (s.status === 'ready' ? s : { status: 'loading' }));
    fetchEvents(request, search).then(
      (events) => current && setState({ status: 'ready', events }),
      (e) => current && setState({ status: 'error', message: errorMessage(e) }),
    );
    return () => {
      current = false;
    };
  }, [request, search, reloads, listing]);

  const filtered = search !== null && Object.keys(search).some((key) => key !== 'category');
  const listTitle = category ? (filtered ? 'Search results' : `Upcoming ${CATEGORY_TITLES[category].toLowerCase()}`) : search ? 'Search results' : 'All events';

  return (
    <section className="space-y-12">
      {category ? (
        <div className="space-y-6">
          <Link to="/" className="inline-block text-sm font-medium text-neutral-400 hover:text-white">
            ← All types
          </Link>
          <div className="relative isolate flex min-h-64 flex-col justify-end overflow-hidden rounded-3xl border border-white/10 p-6 sm:min-h-80 sm:p-10">
            <div aria-hidden="true" className="absolute inset-0 -z-10 bg-cover bg-center opacity-60" style={{ backgroundImage: `url(${categoryPhoto(category, 1600)})` }} />
            <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-black via-black/50 to-transparent" />
            <h1 className="text-5xl font-semibold sm:text-7xl">{CATEGORY_TITLES[category]}</h1>
            <p className="mt-3 max-w-xl text-lg text-neutral-300">{CATEGORY_BLURBS[category]}</p>
          </div>
          <SearchForm key={category} initial={null} onSearch={runSearch} onClear={clearSearch} />
        </div>
      ) : (
      <>
      <div className="space-y-8">
        <div className="max-w-3xl">
          <h1 className="text-5xl font-semibold sm:text-7xl">Upcoming events</h1>
          <p className="mt-5 max-w-xl text-lg text-neutral-400 sm:text-xl">Find something worth an encore. Concerts, conferences, sports and theatre, all in one place.</p>
        </div>
        <SearchForm initial={search} onSearch={runSearch} onClear={clearSearch} />
      </div>
      {/* The type rows are the front page's way in; the events page goes straight to the list. */}
      {!showAll && (
        <div className="space-y-4">
          <CategoryTiles />
          <Link to="/events" className="inline-block text-sm font-medium text-neutral-400 hover:text-white">
            Browse all events →
          </Link>
        </div>
      )}
      </>
      )}
      {listing && (
        <div className="space-y-6">
          <h2 className="text-3xl font-semibold sm:text-4xl">{listTitle}</h2>
          {state.status === 'loading' && (
            <>
              <p className="sr-only">Loading events…</p>
              <ul aria-hidden="true" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[0, 1, 2, 3].map((i) => (
                  <li key={i} className="surface h-80 animate-pulse rounded-2xl" />
                ))}
              </ul>
            </>
          )}
          {state.status === 'error' && (
            <div className="space-y-2">
              <Alert>{state.message}</Alert>
              <button type="button" onClick={reload} className="rounded-lg border border-white/15 px-3 py-1 text-sm hover:bg-white/10">
                Try again
              </button>
            </div>
          )}
          {state.status === 'ready' &&
            (state.events.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-white/10 bg-white/[0.02] p-8 text-center text-neutral-500">
                {filtered || (search && !category) ? 'No events match your search.' : category ? `No upcoming ${CATEGORY_TITLES[category].toLowerCase()} right now.` : 'No upcoming events right now.'}
              </p>
            ) : (
              <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {state.events.map((event) => (
                  <li key={event.id}>
                    <EventCard event={event} />
                  </li>
                ))}
              </ul>
            ))}
        </div>
      )}
    </section>
  );
}

/** `/category/:category`: one type of event on a page of its own. */
export function CategoryPage() {
  const { category: param } = useParams();
  if (!CATEGORIES.includes(param as Category)) return <Navigate to="/events" replace />;
  return <EventsPage key={param} showAll category={param as Category} />;
}
