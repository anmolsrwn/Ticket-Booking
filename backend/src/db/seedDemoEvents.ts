/**
 * CLI entry point: `npm run seed:demo` adds sample events so a new site is not empty.
 * Events whose code already exists are left alone, so it is safe to run on every start.
 */
import { pool } from './pool';

const EVENTS: [code: string, name: string, venue: string, category: string, startsAt: string, priceCents: number, seats: number][] = [
  ['SYMPH-2026', 'New Year Symphony Gala', 'Grand Concert Hall', 'concert', '2026-12-31T20:00:00Z', 8500, 350],
  ['INDIE-2027', 'Indie Rooftop Sessions', 'Skyline Rooftop', 'concert', '2027-01-09T19:00:00Z', 1800, 60],
  ['ROCK-2027', 'Rock Night', 'City Arena', 'concert', '2027-01-15T18:30:00Z', 4999, 200],
  ['HOOPS-2027', 'Basketball All-Stars', 'Metro Sports Arena', 'sports', '2027-01-18T19:00:00Z', 4000, 800],
  ['JAZZ-2027', 'Jazz by the Lake', 'Lakeside Pavilion', 'concert', '2027-01-22T19:00:00Z', 3500, 120],
  ['IMPROV-2027', 'Improv Comedy Night', 'Black Box Studio', 'theatre', '2027-01-23T20:30:00Z', 1200, 90],
  ['STARTUP-2027', 'Startup Founders Meetup', 'Innovation Hub', 'conference', '2027-01-27T17:00:00Z', 0, 150],
  ['UNPLUG-2027', 'Acoustic Unplugged', 'The Old Mill Cafe', 'concert', '2027-01-30T19:30:00Z', 1500, 0],
  ['AI-2027', 'AI and the Future of Work', 'Tech Park Auditorium', 'conference', '2027-02-11T09:30:00Z', 19900, 400],
  ['CRICKET-2027', 'T20 Cricket Final', 'National Stadium', 'sports', '2027-02-14T14:00:00Z', 3000, 5000],
  ['TECH-2027', 'Frontend Summit', 'Convention Center', 'conference', '2027-02-20T09:00:00Z', 12900, 500],
  ['LIONKING-2027', 'The Lion King Musical', 'Royal Theatre', 'theatre', '2027-02-27T18:00:00Z', 9000, 450],
  ['DERBY-2027', 'City Derby', 'National Stadium', 'sports', '2027-03-05T16:00:00Z', 6000, 1000],
  ['HAMLET-2027', 'Hamlet', 'Royal Theatre', 'theatre', '2027-03-12T19:30:00Z', 4500, 3],
  ['DESIGN-2027', 'Design Systems Day', 'Convention Center', 'conference', '2027-03-18T09:00:00Z', 9900, 250],
  ['MARATHON-2027', 'City Half Marathon', 'Central Park Start Line', 'sports', '2027-03-21T06:00:00Z', 2000, 3000],
  ['MACBETH-2027', 'Macbeth Under the Stars', 'Open Air Amphitheatre', 'theatre', '2027-03-27T19:30:00Z', 3500, 200],
  ['TENNIS-2027', 'Open Tennis Semi-Finals', 'Green Court Club', 'sports', '2027-04-02T11:00:00Z', 5500, 600],
  ['EDM-2027', 'Neon Nights EDM Festival', 'Riverside Grounds', 'concert', '2027-04-10T17:00:00Z', 7500, 2500],
];

async function main(): Promise<void> {
  let added = 0;
  for (const [code, name, venue, category, startsAt, priceCents, seats] of EVENTS) {
    const result = await pool.query(
      `INSERT INTO events (code, name, venue, category, starts_at, ticket_price_cents, seats_available)
       SELECT $1::text, $2::text, $3::text, $4::event_category, $5::timestamptz, $6::integer, $7::integer
       WHERE NOT EXISTS (SELECT 1 FROM events WHERE upper(code) = upper($1))`,
      [code, name, venue, category, startsAt, priceCents, seats],
    );
    added += result.rowCount ?? 0;
  }
  console.log(`Sample events: ${added} added, ${EVENTS.length - added} already there.`);
}

main()
  .catch((error: unknown) => {
    console.error('Seeding sample events failed:', error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
