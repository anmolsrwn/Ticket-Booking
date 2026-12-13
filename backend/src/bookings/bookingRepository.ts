import type { PoolClient } from 'pg';
import { isForeignKeyViolation } from '../db/errors';
import { pool } from '../db/pool';
import type { Category } from '../events/types';
import type { Attendee, Booking, BookingStatus } from './types';

type Queryable = Pick<PoolClient, 'query'>;

interface BookingRow {
  id: string;
  tickets: number;
  unit_price_cents: number;
  total_price_cents: number;
  status: BookingStatus;
  booked_at: Date;
  cancelled_at: Date | null;
  can_cancel: boolean;
  attendee_name: string | null;
  attendee_email: string | null;
  attendee_phone: string | null;
  event_id: string;
  event_code: string;
  event_name: string;
  event_venue: string;
  event_category: Category;
  event_starts_at: Date;
}

const SELECT_BOOKING = `
  SELECT b.id, b.tickets, b.unit_price_cents, b.total_price_cents, b.status,
         b.booked_at, b.cancelled_at, b.attendee_name, b.attendee_email, b.attendee_phone,
         (b.status = 'confirmed' AND e.starts_at > now()) AS can_cancel,
         e.id AS event_id, e.code AS event_code, e.name AS event_name,
         e.venue AS event_venue, e.category AS event_category, e.starts_at AS event_starts_at
  FROM bookings b
  JOIN events e ON e.id = b.event_id`;

function toBooking(row: BookingRow): Booking {
  return {
    id: row.id,
    tickets: row.tickets,
    unitPriceCents: row.unit_price_cents,
    totalPriceCents: row.total_price_cents,
    status: row.status,
    bookedAt: row.booked_at.toISOString(),
    cancelledAt: row.cancelled_at ? row.cancelled_at.toISOString() : null,
    canCancel: row.can_cancel,
    // The table's check constraint keeps the three columns all set or all null.
    attendee: row.attendee_name === null
      ? null
      : { name: row.attendee_name, email: row.attendee_email as string, phone: row.attendee_phone as string },
    event: {
      id: row.event_id,
      code: row.event_code,
      name: row.event_name,
      venue: row.event_venue,
      category: row.event_category,
      startsAt: row.event_starts_at.toISOString(),
    },
  };
}

/** The fields needed to decide whether a booking may be cancelled. */
export interface CancellationCheck {
  userId: string;
  eventId: string;
  tickets: number;
  status: BookingStatus;
  eventStarted: boolean;
}

/** Plain SQL access to bookings. Write methods take the transaction's client. */
export const bookingRepository = {
  async findById(id: string, db: Queryable): Promise<Booking | null> {
    const { rows } = await db.query<BookingRow>(`${SELECT_BOOKING} WHERE b.id = $1`, [id]);
    return rows[0] ? toBooking(rows[0]) : null;
  },

  /** Like findById, for a booking this transaction just wrote. */
  async getById(id: string, db: Queryable): Promise<Booking> {
    const booking = await this.findById(id, db);
    if (!booking) throw new Error(`Booking ${id} vanished inside its own transaction`);
    return booking;
  },

  async findByUser(userId: string): Promise<Booking[]> {
    const { rows } = await pool.query<BookingRow>(
      `${SELECT_BOOKING} WHERE b.user_id = $1 ORDER BY b.booked_at DESC, b.id`,
      [userId],
    );
    return rows.map(toBooking);
  },

  /**
   * Takes `tickets` seats in one conditional UPDATE, which also row-locks the
   * event. Returns the current ticket price, or null when the event is missing,
   * has started or has too few seats.
   */
  async takeSeats(db: Queryable, eventId: string, tickets: number): Promise<number | null> {
    const { rows } = await db.query<{ ticket_price_cents: number }>(
      `UPDATE events SET seats_available = seats_available - $2, updated_at = now()
       WHERE id = $1 AND starts_at > now() AND seats_available >= $2
       RETURNING ticket_price_cents`,
      [eventId, tickets],
    );
    return rows[0]?.ticket_price_cents ?? null;
  },

  async returnSeats(db: Queryable, eventId: string, tickets: number): Promise<void> {
    await db.query(
      'UPDATE events SET seats_available = seats_available + $2, updated_at = now() WHERE id = $1',
      [eventId, tickets],
    );
  },

  /** Inserts a confirmed booking. Returns null when the user no longer exists. */
  async insert(
    db: Queryable,
    input: { userId: string; eventId: string; tickets: number; unitPriceCents: number; attendee?: Attendee },
  ): Promise<string | null> {
    try {
      const { rows } = await db.query<{ id: string }>(
        `INSERT INTO bookings (user_id, event_id, tickets, unit_price_cents, total_price_cents,
                               attendee_name, attendee_email, attendee_phone)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
        [
          input.userId, input.eventId, input.tickets, input.unitPriceCents, input.tickets * input.unitPriceCents,
          input.attendee?.name ?? null, input.attendee?.email ?? null, input.attendee?.phone ?? null,
        ],
      );
      return rows[0].id;
    } catch (error) {
      if (isForeignKeyViolation(error, 'bookings_user_id_fkey')) return null;
      throw error;
    }
  },

  /** Reads and row-locks a booking so concurrent cancels are serialised. */
  async lockForCancellation(db: Queryable, id: string): Promise<CancellationCheck | null> {
    const { rows } = await db.query<{
      user_id: string; event_id: string; tickets: number; status: BookingStatus; event_started: boolean;
    }>(
      `SELECT b.user_id, b.event_id, b.tickets, b.status, e.starts_at <= now() AS event_started
       FROM bookings b JOIN events e ON e.id = b.event_id
       WHERE b.id = $1
       FOR UPDATE OF b`,
      [id],
    );
    const row = rows[0];
    return row
      ? { userId: row.user_id, eventId: row.event_id, tickets: row.tickets, status: row.status, eventStarted: row.event_started }
      : null;
  },

  async markCancelled(db: Queryable, id: string): Promise<void> {
    await db.query("UPDATE bookings SET status = 'cancelled', cancelled_at = now() WHERE id = $1", [id]);
  },
};
