import { useState, type FormEvent } from 'react';
import { errorMessage } from '../api/client';
import type { Event } from '../api/types';
import { Alert } from './Alert';
import { FormField } from './FormField';
import { Modal } from './Modal';

export const MAX_SEATS_TO_ADD = 100_000;

interface AddSeatsModalProps {
  event: Event;
  onClose(): void;
  onAdd(seats: number): Promise<void>;
}

export function AddSeatsModal({ event, onClose, onAdd }: AddSeatsModalProps) {
  const [seats, setSeats] = useState('');
  const [invalid, setInvalid] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const n = /^\d+$/.test(seats.trim()) ? Number(seats) : 0;
    if (n < 1 || n > MAX_SEATS_TO_ADD) return setInvalid('Enter a whole number from 1 to 100,000');
    setInvalid(null);
    setError(null);
    setBusy(true);
    try {
      await onAdd(n);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <Modal title={`Add seats to ${event.name}`} onClose={onClose}>
      <form noValidate onSubmit={submit} className="mt-4 space-y-3">
        {error && <Alert>{error}</Alert>}
        <p className="text-sm text-slate-600">Currently {event.seatsAvailable} seats available.</p>
        <FormField label="Seats to add" inputMode="numeric" autoFocus value={seats} error={invalid ?? undefined} onChange={(e) => setSeats(e.target.value)} />
        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} className="rounded-md border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50">
            Cancel
          </button>
          <button type="submit" disabled={busy} className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50">
            {busy ? 'Adding…' : 'Add seats'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
