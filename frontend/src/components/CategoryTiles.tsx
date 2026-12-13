import { useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchEvents } from '../api/events';
import type { Category, Event } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { CATEGORY_BLURBS, CATEGORY_TITLES, categoryPhoto, eventPhoto } from '../lib/eventMedia';
import { formatPrice } from '../lib/format';

const ORDER: Category[] = ['concert', 'sports', 'theatre', 'conference'];
const dayFormat = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' });

type Preview = { status: 'loading' } | { status: 'ready'; events: Event[] } | { status: 'error' };

/** The next few events of one type, shown when its row is hovered or focused. */
function PreviewRow({ category, preview }: { category: Category; preview: Preview | undefined }) {
  if (!preview || preview.status === 'loading') {
    return (
      <ul aria-hidden="true" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <li key={i} className="surface h-40 animate-pulse rounded-xl" />
        ))}
      </ul>
    );
  }
  if (preview.status === 'error') return <p className="text-sm text-neutral-500">Couldn't load events right now.</p>;
  if (preview.events.length === 0) return <p className="text-sm text-neutral-500">No upcoming {CATEGORY_TITLES[category].toLowerCase()} right now.</p>;
  return (
    <ul aria-label={`Upcoming ${CATEGORY_TITLES[category].toLowerCase()}`} className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {preview.events.slice(0, 4).map((event) => (
        <li key={event.id}>
          <Link to={`/events/${event.id}`} className="surface group/card block overflow-hidden rounded-xl hover:border-white/30">
            <div aria-hidden="true" className="h-24 bg-cover bg-center transition duration-500 group-hover/card:scale-105" style={{ backgroundImage: `url(${eventPhoto(event, 400)})` }} />
            <div className="p-3">
              <p className="truncate text-sm font-semibold">{event.name}</p>
              <p className="truncate text-xs text-neutral-400">
                {dayFormat.format(new Date(event.startsAt))} · {event.venue}
              </p>
              <p className="mt-1 text-sm font-medium">{event.ticketPriceCents === 0 ? 'Free' : formatPrice(event.ticketPriceCents)}</p>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/**
 * One wide row per type, stacked one under another. Hovering (or tabbing into) a
 * row shows its next four events; clicking the row opens the type's own page.
 */
export function CategoryTiles() {
  const { request } = useAuth();
  const [previews, setPreviews] = useState<Partial<Record<Category, Preview>>>({});

  function loadPreview(category: Category) {
    if (previews[category]) return;
    setPreviews((p) => ({ ...p, [category]: { status: 'loading' } }));
    fetchEvents(request, { category }).then(
      (events) => setPreviews((p) => ({ ...p, [category]: { status: 'ready', events } })),
      () => setPreviews((p) => ({ ...p, [category]: { status: 'error' } })),
    );
  }

  return (
    <nav aria-label="Browse by type" className="space-y-3">
      {ORDER.map((category) => (
        <div
          key={category}
          onMouseEnter={() => loadPreview(category)}
          onFocus={() => loadPreview(category)}
          className="group surface overflow-hidden rounded-2xl transition hover:border-white/30"
        >
          <Link to={`/category/${category}`} className="relative isolate flex h-28 items-center justify-between gap-4 overflow-hidden px-5 sm:h-32 sm:px-8">
            <span
              aria-hidden="true"
              className="absolute inset-0 -z-10 bg-cover bg-center opacity-60 transition duration-500 group-hover:scale-105 group-hover:opacity-80"
              style={{ backgroundImage: `url(${categoryPhoto(category, 1600)})` }}
            />
            <span aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-r from-black via-black/60 to-transparent" />
            <span>
              <span className="block text-2xl font-semibold tracking-tight sm:text-3xl">{CATEGORY_TITLES[category]}</span>
              <span className="mt-0.5 block text-sm text-neutral-300">{CATEGORY_BLURBS[category]}</span>
            </span>
            <span aria-hidden="true" className="rounded-full bg-white/10 px-4 py-2 text-sm font-medium backdrop-blur group-hover:bg-white group-hover:text-black">
              See all →
            </span>
          </Link>
          <div className="hidden p-4 group-focus-within:block group-hover:block sm:p-5">
            <PreviewRow category={category} preview={previews[category]} />
          </div>
        </div>
      ))}
    </nav>
  );
}
