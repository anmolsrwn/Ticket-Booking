import { useEffect, useId, useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { bookEvent } from '../api/bookings';
import { errorMessage } from '../api/client';
import type { Attendee, Event } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { Alert } from '../components/Alert';
import { FormField } from '../components/FormField';
import { bookability } from '../lib/bookability';
import { attendeeErrors, ticketError } from '../lib/checkout';
import { eventPhoto } from '../lib/eventMedia';
import { formatDateTime, formatPrice, plural } from '../lib/format';
import { EventStatus, useEvent } from './EventDetailPage';

type Step = 'tickets' | 'details' | 'review';
const isStep = (value: string | undefined): value is Step => value === 'tickets' || value === 'details' || value === 'review';

interface Draft {
  tickets: string;
  attendee: Attendee;
}

/** The checkout in progress for one event, kept for the browser tab so each step can be its own page. */
function useDraft(eventId: string, initial: Draft) {
  const key = `encore.checkout.${eventId}`;
  const [draft, setDraft] = useState<Draft>(() => {
    try {
      return { ...initial, ...JSON.parse(sessionStorage.getItem(key) ?? '{}') };
    } catch {
      return initial;
    }
  });
  useEffect(() => sessionStorage.setItem(key, JSON.stringify(draft)), [key, draft]);
  const clear = () => sessionStorage.removeItem(key);
  return [draft, setDraft, clear] as const;
}
const STEPS: { id: Step; label: string }[] = [
  { id: 'tickets', label: 'Tickets' },
  { id: 'details', label: 'Your details' },
  { id: 'review', label: 'Review and confirm' },
];

const primary = 'rounded-full bg-white px-6 py-2.5 text-sm font-medium text-black hover:bg-white/85 disabled:opacity-50';
const secondary = 'rounded-full bg-white/10 px-6 py-2.5 text-sm font-medium hover:bg-white/15';

function Stepper({ step }: { step: Step }) {
  const current = STEPS.findIndex((s) => s.id === step);
  return (
    <ol aria-label="Checkout steps" className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
      {STEPS.map((s, i) => (
        <li key={s.id} aria-current={i === current ? 'step' : undefined} className="flex items-center gap-3">
          <span
            className={`grid h-7 w-7 place-items-center rounded-full text-xs font-semibold ${
              i < current ? 'bg-emerald-400 text-black' : i === current ? 'bg-white text-black' : 'bg-white/10 text-neutral-400'
            }`}
          >
            {i < current ? '✓' : i + 1}
          </span>
          <span className={i === current ? 'font-medium text-white' : 'text-neutral-500'}>{s.label}</span>
          {i < STEPS.length - 1 && <span aria-hidden="true" className="h-px w-8 bg-white/15" />}
        </li>
      ))}
    </ol>
  );
}

function OrderSummary({ event, count }: { event: Event; count: number }) {
  return (
    <aside aria-label="Order summary" className="surface h-fit overflow-hidden rounded-3xl lg:sticky lg:top-24">
      <div className="h-28 bg-cover bg-center opacity-80" style={{ backgroundImage: `url(${eventPhoto(event, 700)})` }} />
      <div className="space-y-4 p-6">
        <div>
          <p className="text-xs font-medium tracking-wide text-neutral-500 uppercase">Order summary</p>
          <p className="mt-1 text-lg font-semibold">{event.name}</p>
          <p className="text-sm text-neutral-400">
            {event.venue} · <time dateTime={event.startsAt}>{formatDateTime(event.startsAt)}</time>
          </p>
        </div>
        <dl className="space-y-2 border-t border-white/10 pt-4 text-sm">
          <div className="flex justify-between">
            <dt className="text-neutral-400">
              {plural(count, 'ticket', 'tickets')} × {formatPrice(event.ticketPriceCents)}
            </dt>
            <dd>{formatPrice(event.ticketPriceCents * count)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-neutral-400">Booking fee</dt>
            <dd>Free</dd>
          </div>
          <div className="flex justify-between border-t border-white/10 pt-3 text-base font-semibold">
            <dt>Total</dt>
            <dd data-testid="booking-total">{formatPrice(event.ticketPriceCents * count)}</dd>
          </div>
        </dl>
      </div>
    </aside>
  );
}

function Checkout({ event, step }: { event: Event; step: Step }) {
  const { request, user } = useAuth();
  const navigate = useNavigate();
  const inputId = useId();
  const [draft, setDraft, clearDraft] = useDraft(event.id, {
    tickets: '1',
    attendee: { name: user?.name ?? '', email: user?.email ?? '', phone: '' },
  });
  const { tickets, attendee } = draft;
  const setTickets = (value: string) => setDraft((d) => ({ ...d, tickets: value }));
  const setAttendee = (update: (a: Attendee) => Attendee) => setDraft((d) => ({ ...d, attendee: update(d.attendee) }));
  const base = `/events/${event.id}/checkout`;
  const [showErrors, setShowErrors] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const status = bookability(event);
  const invalid = ticketError(tickets, event.seatsAvailable);
  const count = invalid ? 0 : Number(tickets);
  const detailErrors = attendeeErrors(attendee);
  const clean = { name: attendee.name.trim(), email: attendee.email.trim(), phone: attendee.phone.trim() };
  const set = (key: keyof Attendee) => (e: { target: { value: string } }) => setAttendee((a) => ({ ...a, [key]: e.target.value }));

  function toDetails(e: FormEvent) {
    e.preventDefault();
    if (!invalid) navigate(`${base}/details`);
  }

  function toReview(e: FormEvent) {
    e.preventDefault();
    if (Object.keys(detailErrors).length) return setShowErrors(true);
    navigate(`${base}/review`);
  }

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      const booking = await bookEvent(request, event.id, count, clean);
      clearDraft();
      navigate(`/bookings/${booking.id}/confirmation`, { state: { booking } });
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  // A later step opened directly (or after a reload) still needs the earlier steps to be valid.
  if (step !== 'tickets' && invalid) return <Navigate to={`${base}/tickets`} replace />;
  if (step === 'review' && Object.keys(detailErrors).length) return <Navigate to={`${base}/details`} replace />;

  if (!status.canBook) {
    return (
      <div className="space-y-4">
        <h1 className="text-4xl font-semibold">Tickets unavailable</h1>
        <p className="text-neutral-400">{status.reason === 'started' ? 'This event has already started.' : 'This event is sold out.'}</p>
        <Link to="/events" className="inline-block text-sm font-medium text-neutral-400 hover:text-white">
          ← Back to all events
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="space-y-5">
        <Link to={`/events/${event.id}`} className="inline-block text-sm font-medium text-neutral-400 hover:text-white">
          ← {event.name}
        </Link>
        <h1 className="text-4xl font-semibold sm:text-5xl">Checkout</h1>
        <Stepper step={step} />
      </div>

      <div className="grid gap-8 lg:grid-cols-[1fr_22rem]">
        <div className="surface rounded-3xl p-6 sm:p-8">
          {step === 'tickets' && (
            <form noValidate onSubmit={toDetails} className="space-y-6">
              <h2 className="text-2xl font-semibold">How many tickets?</h2>
              <p className="flex justify-between text-sm">
                <span>{formatPrice(event.ticketPriceCents)} each</span>
                <span className="text-neutral-400">{plural(event.seatsAvailable, 'seat', 'seats')} left</span>
              </p>
              <div>
                <label htmlFor={inputId} className="mb-1.5 block text-xs font-medium text-neutral-500">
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
                  className="w-32 rounded-lg border border-white/15 bg-white/[0.03] px-3.5 py-2.5 text-white aria-invalid:border-red-500"
                />
                {invalid && (
                  <p id={`${inputId}-error`} className="mt-1 text-sm text-red-400">
                    {invalid}
                  </p>
                )}
              </div>
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Link to={`/events/${event.id}`} className={`text-center ${secondary}`}>
                  Cancel
                </Link>
                <button type="submit" disabled={Boolean(invalid)} className={primary}>
                  Continue
                </button>
              </div>
            </form>
          )}

          {step === 'details' && (
            <form noValidate onSubmit={toReview} className="space-y-5">
              <div>
                <h2 className="text-2xl font-semibold">Your details</h2>
                <p className="mt-1 text-sm text-neutral-400">Who the tickets are for. These details are saved with your booking.</p>
              </div>
              <FormField label="Full name" autoComplete="name" autoFocus value={attendee.name} onChange={set('name')} error={showErrors ? detailErrors.name : undefined} />
              <div className="grid gap-5 sm:grid-cols-2">
                <FormField label="Email" type="email" autoComplete="email" value={attendee.email} onChange={set('email')} error={showErrors ? detailErrors.email : undefined} />
                <FormField
                  label="Phone"
                  type="tel"
                  autoComplete="tel"
                  placeholder="e.g. +91 98765 43210"
                  value={attendee.phone}
                  onChange={set('phone')}
                  error={showErrors ? detailErrors.phone : undefined}
                />
              </div>
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Link to={`${base}/tickets`} className={`text-center ${secondary}`}>
                  Back
                </Link>
                <button type="submit" className={primary}>
                  Review order
                </button>
              </div>
            </form>
          )}

          {step === 'review' && (
            <div className="space-y-6">
              <h2 className="text-2xl font-semibold">Review and confirm</h2>
              {error && <Alert>{error}</Alert>}
              <dl className="grid gap-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-neutral-500">Tickets</dt>
                  <dd className="mt-0.5 font-medium">{plural(count, 'ticket', 'tickets')}</dd>
                </div>
                <div>
                  <dt className="text-neutral-500">Name</dt>
                  <dd className="mt-0.5 font-medium">{clean.name}</dd>
                </div>
                <div>
                  <dt className="text-neutral-500">Email</dt>
                  <dd className="mt-0.5 font-medium">{clean.email}</dd>
                </div>
                <div>
                  <dt className="text-neutral-500">Phone</dt>
                  <dd className="mt-0.5 font-medium">{clean.phone}</dd>
                </div>
              </dl>
              <p className="text-xs text-neutral-500">
                Check the details above. You can cancel from My bookings any time before the event starts.
              </p>
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Link to={`${base}/details`} className={`text-center ${secondary}`}>
                  Back
                </Link>
                <button type="button" onClick={confirm} disabled={busy} className={primary}>
                  {busy ? 'Booking…' : 'Confirm booking'}
                </button>
              </div>
            </div>
          )}
        </div>

        <OrderSummary event={event} count={count} />
      </div>
    </div>
  );
}

/** The checkout for one event: tickets, details, then review, each on its own page with the order summary beside it. */
export function CheckoutPage() {
  const { id = '', step } = useParams();
  const state = useEvent(id);
  if (!isStep(step)) return <Navigate to={`/events/${id}/checkout/tickets`} replace />;
  if (state.status !== 'ready') return <EventStatus state={state} />;
  return <Checkout key={step} event={state.event} step={step} />;
}
