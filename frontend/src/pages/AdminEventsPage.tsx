import { useCallback, useEffect, useId, useState } from 'react';
import { addSeats, createEvent, deleteEvent, updateEvent, type EventInput } from '../api/adminEvents';
import { errorMessage } from '../api/client';
import { fetchEvents } from '../api/events';
import type { Event } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { AddSeatsModal } from '../components/AddSeatsModal';
import { Alert } from '../components/Alert';
import { EventFormModal } from '../components/EventFormModal';
import { Modal } from '../components/Modal';
import { formatDateTime, formatPrice, plural } from '../lib/format';

type State = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; events: Event[] };
type Dialog = { kind: 'create' } | { kind: 'edit' | 'delete' | 'seats'; event: Event } | null;

const secondary = 'rounded-md border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-50';

function AdminEventCard({ event, onAction }: { event: Event; onAction(d: Dialog): void }) {
  const headingId = useId();
  return (
    <article aria-labelledby={headingId} className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm md:flex-row md:items-center md:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h2 id={headingId} className="text-lg font-semibold">
            {event.name}
          </h2>
          <span className="font-mono text-xs text-slate-500">{event.code}</span>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs capitalize text-slate-700">{event.category}</span>
        </div>
        <p className="text-sm text-slate-600">
          {event.venue} · <time dateTime={event.startsAt}>{formatDateTime(event.startsAt)}</time>
        </p>
        <p className="mt-1 text-sm">
          {formatPrice(event.ticketPriceCents)} · {plural(event.seatsAvailable, 'seat', 'seats')} available
        </p>
      </div>
      <div className="grid shrink-0 grid-cols-3 gap-2 md:flex">
        <button type="button" className={secondary} onClick={() => onAction({ kind: 'edit', event })}>
          Edit
        </button>
        <button type="button" className={secondary} onClick={() => onAction({ kind: 'seats', event })}>
          Add seats
        </button>
        <button type="button" className="rounded-md border border-red-300 px-3 py-1.5 text-sm text-red-700 hover:bg-red-50" onClick={() => onAction({ kind: 'delete', event })}>
          Delete
        </button>
      </div>
    </article>
  );
}

function DeleteModal({ event, onClose, onConfirm }: { event: Event; onClose(): void; onConfirm(): Promise<void> }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      await onConfirm();
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }
  return (
    <Modal title={`Delete ${event.name}?`} onClose={onClose}>
      <div className="mt-3 space-y-4">
        {error && <Alert>{error}</Alert>}
        <p className="text-sm text-slate-700">This removes the event for good. Events with confirmed bookings cannot be deleted.</p>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} className="rounded-md border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50">
            Keep event
          </button>
          <button type="button" onClick={confirm} disabled={busy} className="rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50">
            {busy ? 'Deleting…' : 'Yes, delete'}
          </button>
        </div>
      </div>
    </Modal>
  );
}

/** Admin screen to create, edit and delete events and add seats. */
export function AdminEventsPage() {
  const { request } = useAuth();
  const [state, setState] = useState<State>({ status: 'loading' });
  const [reloads, setReloads] = useState(0);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    fetchEvents(request, null).then(
      (events) => current && setState({ status: 'ready', events }),
      (e) => current && setState({ status: 'error', message: errorMessage(e) }),
    );
    return () => {
      current = false;
    };
  }, [request, reloads]);

  const close = useCallback(() => setDialog(null), []);
  const done = (message: string) => {
    setNotice(message);
    setDialog(null);
    setReloads((n) => n + 1);
  };

  async function save(input: EventInput) {
    if (dialog?.kind === 'edit') {
      const saved = await updateEvent(request, dialog.event.id, input);
      done(`Saved ${saved.name}.`);
    } else {
      const saved = await createEvent(request, input);
      done(`Created ${saved.name}.`);
    }
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold tracking-tight">Manage events</h1>
        <button type="button" onClick={() => setDialog({ kind: 'create' })} className="w-full rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 sm:w-auto">
          New event
        </button>
      </div>
      {notice && <Alert tone="success">{notice}</Alert>}
      {state.status === 'loading' && <p className="text-slate-500">Loading events…</p>}
      {state.status === 'error' && <Alert>{state.message}</Alert>}
      {state.status === 'ready' &&
        (state.events.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-slate-500">No upcoming events. Create one to get started.</p>
        ) : (
          <ul className="space-y-3">
            {state.events.map((event) => (
              <li key={event.id}>
                <AdminEventCard event={event} onAction={setDialog} />
              </li>
            ))}
          </ul>
        ))}
      {(dialog?.kind === 'create' || dialog?.kind === 'edit') && (
        <EventFormModal event={dialog.kind === 'edit' ? dialog.event : undefined} onClose={close} onSave={save} />
      )}
      {dialog?.kind === 'delete' && (
        <DeleteModal
          event={dialog.event}
          onClose={close}
          onConfirm={async () => {
            await deleteEvent(request, dialog.event.id);
            done(`Deleted ${dialog.event.name}.`);
          }}
        />
      )}
      {dialog?.kind === 'seats' && (
        <AddSeatsModal
          event={dialog.event}
          onClose={close}
          onAdd={async (seats) => {
            const updated = await addSeats(request, dialog.event.id, seats);
            setState((s) => (s.status === 'ready' ? { ...s, events: s.events.map((e) => (e.id === updated.id ? updated : e)) } : s));
            setNotice(`Added ${plural(seats, 'seat', 'seats')} to ${updated.name}.`);
            setDialog(null);
          }}
        />
      )}
    </section>
  );
}
