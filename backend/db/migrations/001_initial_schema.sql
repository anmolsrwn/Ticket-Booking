-- Initial schema for the Event Ticket Booking System.
-- Money is stored as integer cents to avoid floating point rounding.

CREATE TYPE user_role      AS ENUM ('user', 'admin');
CREATE TYPE event_category AS ENUM ('concert', 'conference', 'sports', 'theatre');
CREATE TYPE booking_status AS ENUM ('confirmed', 'cancelled');

CREATE TABLE users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT NOT NULL,
  email         TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role          user_role NOT NULL DEFAULT 'user',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX users_email_key ON users (lower(email));

CREATE TABLE events (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code               TEXT NOT NULL,
  name               TEXT NOT NULL,
  venue              TEXT NOT NULL,
  category           event_category NOT NULL,
  starts_at          TIMESTAMPTZ NOT NULL,
  ticket_price_cents INTEGER NOT NULL CONSTRAINT events_ticket_price_cents_check CHECK (ticket_price_cents >= 0),
  seats_available    INTEGER NOT NULL CONSTRAINT events_seats_available_check CHECK (seats_available >= 0),
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- Event codes are unique ignoring case ("ROCK-1" clashes with "rock-1").
CREATE UNIQUE INDEX events_code_key ON events (upper(code));
CREATE INDEX events_starts_at_idx ON events (starts_at);

CREATE TABLE bookings (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           UUID NOT NULL REFERENCES users (id),
  -- Deleting an event is blocked in the app while confirmed bookings exist;
  -- any remaining (cancelled) bookings go with it.
  event_id          UUID NOT NULL REFERENCES events (id) ON DELETE CASCADE,
  tickets           INTEGER NOT NULL CHECK (tickets >= 1),
  -- Ticket price copied at booking time, so later price changes don't alter totals.
  unit_price_cents  INTEGER NOT NULL CHECK (unit_price_cents >= 0),
  total_price_cents INTEGER NOT NULL,
  status            booking_status NOT NULL DEFAULT 'confirmed',
  booked_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  cancelled_at      TIMESTAMPTZ,
  CONSTRAINT bookings_total_price_check CHECK (total_price_cents = tickets * unit_price_cents),
  CONSTRAINT bookings_cancelled_at_check CHECK ((status = 'cancelled') = (cancelled_at IS NOT NULL))
);
CREATE INDEX bookings_user_id_idx  ON bookings (user_id);
CREATE INDEX bookings_event_id_idx ON bookings (event_id);
