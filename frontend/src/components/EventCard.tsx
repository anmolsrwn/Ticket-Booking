import { useId } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { Event } from '../api/types';
import { bookability } from '../lib/bookability';
import { eventPhoto } from '../lib/eventMedia';
import { formatDateTime, formatPrice, plural } from '../lib/format';

const categoryStyles: Record<Event['category'], string> = {
  concert: 'bg-pink-500/25 text-pink-200',
  conference: 'bg-sky-500/25 text-sky-200',
  sports: 'bg-emerald-500/25 text-emerald-200',
  theatre: 'bg-amber-500/25 text-amber-200',
};

const monthFormat = new Intl.DateTimeFormat('en-US', { month: 'short' });
const dayFormat = new Intl.DateTimeFormat('en-US', { day: 'numeric' });

export function EventCard({ event }: { event: Event }) {
  const headingId = useId();
  const navigate = useNavigate();
  const soldOut = event.seatsAvailable === 0;
  const status = bookability(event);
  const starts = new Date(event.startsAt);
  return (
    <article aria-labelledby={headingId} className="surface group flex h-full flex-col overflow-hidden rounded-2xl hover:border-white/20">
      <div className="relative h-32 overflow-hidden">
        <span
          aria-hidden="true"
          className="absolute inset-0 bg-cover bg-center opacity-80 transition duration-500 group-hover:scale-105"
          style={{ backgroundImage: `url(${eventPhoto(event, 600)})` }}
        />
        <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#0f0f0f] to-transparent" />
        <div aria-hidden="true" className="absolute top-3 left-3 flex w-12 flex-col items-center rounded-lg bg-black/70 py-1.5 backdrop-blur">
          <span className="text-[10px] font-semibold tracking-widest text-neutral-300 uppercase">{monthFormat.format(starts)}</span>
          <span className="text-xl leading-tight font-semibold">{dayFormat.format(starts)}</span>
        </div>
        <span className={`absolute top-3 right-3 rounded-full px-2.5 py-0.5 text-xs font-medium capitalize backdrop-blur ${categoryStyles[event.category]}`}>
          {event.category}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-5 pt-3">
        <h2 id={headingId} className="text-lg leading-snug font-semibold">
          <Link to={`/events/${event.id}`} className="hover:underline">
            {event.name}
          </Link>
        </h2>
        <p className="mt-1 text-sm text-neutral-400">{event.venue}</p>
        <p className="text-sm text-neutral-500">
          <time dateTime={event.startsAt}>{formatDateTime(event.startsAt)}</time>
        </p>
        {!status.canBook && status.reason === 'started' && <p className="mt-2 text-sm text-amber-300">This event has already started.</p>}
        <div className="mt-auto pt-5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold tracking-tight">{formatPrice(event.ticketPriceCents)}</span>
            <span className={`text-xs ${soldOut ? 'font-semibold text-red-400' : 'text-neutral-500'}`}>
              {soldOut ? 'Sold out' : `${plural(event.seatsAvailable, 'seat', 'seats')} left`}
            </span>
          </div>
          <button
            type="button"
            disabled={!status.canBook}
            onClick={() => navigate(`/events/${event.id}/checkout`)}
            className="mt-3 w-full rounded-full bg-white px-5 py-2 text-sm font-medium text-black hover:bg-white/85 disabled:cursor-not-allowed disabled:bg-neutral-800 disabled:text-neutral-500"
          >
            Book
          </button>
        </div>
      </div>
    </article>
  );
}
