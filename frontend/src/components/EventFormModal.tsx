import { useState, type FormEvent } from 'react';
import type { EventInput } from '../api/adminEvents';
import { ApiError, errorMessage } from '../api/client';
import { CATEGORIES, type Category, type Event } from '../api/types';
import { centsToInput, parsePriceToCents, toLocalInput } from '../lib/format';
import { Alert } from './Alert';
import { FormField } from './FormField';
import { Modal } from './Modal';
import { SelectField } from './SelectField';

type Fields = { code: string; name: string; venue: string; category: Category; startsAt: string; price: string; seats: string };
type Errors = Partial<Record<keyof Fields, string>>;

const CODE_PATTERN = /^[A-Za-z0-9-]{1,20}$/;

/** Server field names (from VALIDATION_ERROR details) mapped to form fields. */
const SERVER_FIELDS: Record<string, keyof Fields> = {
  code: 'code',
  name: 'name',
  venue: 'venue',
  category: 'category',
  startsAt: 'startsAt',
  ticketPriceCents: 'price',
  seatsAvailable: 'seats',
};

function initialFields(event?: Event): Fields {
  if (!event) return { code: '', name: '', venue: '', category: 'concert', startsAt: '', price: '', seats: '' };
  return {
    code: event.code,
    name: event.name,
    venue: event.venue,
    category: event.category,
    startsAt: toLocalInput(event.startsAt),
    price: centsToInput(event.ticketPriceCents),
    seats: String(event.seatsAvailable),
  };
}

/** Checks the form like the server does; returns the request body or the field errors. */
export function toEventInput(f: Fields, now = Date.now()): { input: EventInput } | { errors: Errors } {
  const errors: Errors = {};
  if (!CODE_PATTERN.test(f.code.trim())) errors.code = 'Use up to 20 letters, digits or dashes';
  if (!f.name.trim()) errors.name = 'Enter a name';
  if (!f.venue.trim()) errors.venue = 'Enter a venue';
  const startsAt = f.startsAt ? new Date(f.startsAt) : null;
  if (!startsAt || Number.isNaN(startsAt.getTime())) errors.startsAt = 'Choose a start date and time';
  else if (startsAt.getTime() <= now) errors.startsAt = 'Start time must be in the future';
  const price = parsePriceToCents(f.price);
  if (price === null) errors.price = 'Enter a price like 25 or 25.50';
  const seats = /^\d+$/.test(f.seats.trim()) ? Number(f.seats) : null;
  if (seats === null) errors.seats = 'Enter a whole number of seats, 0 or more';
  if (Object.keys(errors).length) return { errors };
  return {
    input: {
      code: f.code.trim().toUpperCase(),
      name: f.name.trim(),
      venue: f.venue.trim(),
      category: f.category,
      startsAt: startsAt!.toISOString(),
      ticketPriceCents: price!,
      seatsAvailable: seats!,
    },
  };
}

interface EventFormModalProps {
  /** The event to edit; omit to create a new one. */
  event?: Event;
  onClose(): void;
  onSave(input: EventInput): Promise<void>;
}

export function EventFormModal({ event, onClose, onSave }: EventFormModalProps) {
  const [fields, setFields] = useState<Fields>(() => initialFields(event));
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const set = (key: keyof Fields) => (e: { target: { value: string } }) => setFields((f) => ({ ...f, [key]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    const result = toEventInput(fields);
    if ('errors' in result) return setErrors(result.errors);
    setErrors({});
    setError(null);
    setBusy(true);
    try {
      await onSave(result.input);
    } catch (err) {
      const fieldErrors: Errors = {};
      if (err instanceof ApiError) {
        for (const d of err.details ?? []) {
          const key = SERVER_FIELDS[d.field];
          if (key) fieldErrors[key] = d.message;
        }
      }
      setErrors(fieldErrors);
      setError(Object.keys(fieldErrors).length ? null : errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <Modal title={event ? `Edit ${event.name}` : 'New event'} onClose={onClose}>
      <form noValidate onSubmit={submit} className="mt-4 space-y-3">
        {error && <Alert>{error}</Alert>}
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Code" value={fields.code} error={errors.code} onChange={set('code')} placeholder="ROCK-2027" autoCapitalize="characters" />
          <SelectField
            label="Category"
            value={fields.category}
            onChange={set('category')}
            options={CATEGORIES.map((c) => ({ value: c, label: c }))}
          />
        </div>
        <FormField label="Name" value={fields.name} error={errors.name} onChange={set('name')} />
        <FormField label="Venue" value={fields.venue} error={errors.venue} onChange={set('venue')} />
        <FormField label="Starts at" type="datetime-local" value={fields.startsAt} error={errors.startsAt} onChange={set('startsAt')} />
        <div className="grid grid-cols-2 gap-3">
          <FormField label="Ticket price" inputMode="decimal" value={fields.price} error={errors.price} onChange={set('price')} />
          <FormField label="Seats" inputMode="numeric" value={fields.seats} error={errors.seats} onChange={set('seats')} />
        </div>
        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} className="rounded-md border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50">
            Cancel
          </button>
          <button type="submit" disabled={busy} className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50">
            {busy ? 'Saving…' : event ? 'Save changes' : 'Create event'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
