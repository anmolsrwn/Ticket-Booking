-- Contact details of the person attending, asked for before a booking is confirmed.
-- Bookings made before this change have none, so the columns are optional,
-- but a booking has either all three or none of them.
ALTER TABLE bookings ADD COLUMN attendee_name TEXT;
ALTER TABLE bookings ADD COLUMN attendee_email TEXT;
ALTER TABLE bookings ADD COLUMN attendee_phone TEXT;
ALTER TABLE bookings ADD CONSTRAINT bookings_attendee_check CHECK (
  (attendee_name IS NULL AND attendee_email IS NULL AND attendee_phone IS NULL)
  OR (attendee_name IS NOT NULL AND attendee_email IS NOT NULL AND attendee_phone IS NOT NULL)
);
