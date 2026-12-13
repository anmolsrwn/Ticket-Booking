import { useId } from 'react';
import type { Event } from '../api/types';
import { formatDateTime, formatPrice, plural } from '../lib/format';

const categoryStyles: Record<Event['category'], string> = {
  concert: 'bg-pink-100 text-pink-800',
  conference: 'bg-sky-100 text-sky-800',
  sports: 'bg-emerald-100 text-emerald-800',
  theatre: 'bg-amber-100 text-amber-800',
};

export function EventCard({ event }: { event: Event }) {
  const headingId = useId();
  const soldOut = event.seatsAvailable === 0;
  return (
    <article aria-labelledby={headingId} className="flex h-full flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${categoryStyles[event.category]}`}>
          {event.category}
        </span>
        <span className="font-mono text-xs text-slate-400">{event.code}</span>
      </div>
      <h2 id={headingId} className="text-lg font-semibold">
        {event.name}
      </h2>
      <p className="text-sm text-slate-600">{event.venue}</p>
      <p className="mt-1 text-sm text-slate-600">
        <time dateTime={event.startsAt}>{formatDateTime(event.startsAt)}</time>
      </p>
      <div className="mt-auto flex items-end justify-between pt-4">
        <span className="text-xl font-bold">{formatPrice(event.ticketPriceCents)}</span>
        <span className={`text-sm ${soldOut ? 'font-semibold text-red-600' : 'text-slate-600'}`}>
          {soldOut ? 'Sold out' : `${plural(event.seatsAvailable, 'seat', 'seats')} left`}
        </span>
      </div>
    </article>
  );
}
