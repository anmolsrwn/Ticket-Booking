/**
 * CLI entry point: `npm run seed:demo` adds sample events so a new site is not empty.
 * Events whose code already exists are left alone, so it is safe to run on every start.
 */
import { pool } from './pool';

/** Prices are in paise (₹1 = 100). */
const EVENTS: [code: string, name: string, venue: string, category: string, startsAt: string, pricePaise: number, seats: number][] = [
  ['SYMPH-2026', 'New Year Symphony Gala', 'Grand Concert Hall', 'concert', '2026-12-31T20:00:00Z', 250000, 350],
  ['INDIE-2027', 'Indie Rooftop Sessions', 'Skyline Rooftop', 'concert', '2027-01-09T19:00:00Z', 79900, 60],
  ['ROCK-2027', 'Rock Night', 'City Arena', 'concert', '2027-01-15T18:30:00Z', 149900, 200],
  ['HOOPS-2027', 'Basketball All-Stars', 'Metro Sports Arena', 'sports', '2027-01-18T19:00:00Z', 120000, 800],
  ['JAZZ-2027', 'Jazz by the Lake', 'Lakeside Pavilion', 'concert', '2027-01-22T19:00:00Z', 99900, 120],
  ['IMPROV-2027', 'Improv Comedy Night', 'Black Box Studio', 'theatre', '2027-01-23T20:30:00Z', 49900, 90],
  ['STARTUP-2027', 'Startup Founders Meetup', 'Innovation Hub', 'conference', '2027-01-27T17:00:00Z', 0, 150],
  ['UNPLUG-2027', 'Acoustic Unplugged', 'The Old Mill Cafe', 'concert', '2027-01-30T19:30:00Z', 39900, 0],
  ['AI-2027', 'AI and the Future of Work', 'Tech Park Auditorium', 'conference', '2027-02-11T09:30:00Z', 499900, 400],
  ['CRICKET-2027', 'T20 Cricket Final', 'National Stadium', 'sports', '2027-02-14T14:00:00Z', 100000, 5000],
  ['TECH-2027', 'Frontend Summit', 'Convention Center', 'conference', '2027-02-20T09:00:00Z', 349900, 500],
  ['LIONKING-2027', 'The Lion King Musical', 'Royal Theatre', 'theatre', '2027-02-27T18:00:00Z', 299900, 450],
  ['DERBY-2027', 'City Derby', 'National Stadium', 'sports', '2027-03-05T16:00:00Z', 150000, 1000],
  ['HAMLET-2027', 'Hamlet', 'Royal Theatre', 'theatre', '2027-03-12T19:30:00Z', 119900, 3],
  ['DESIGN-2027', 'Design Systems Day', 'Convention Center', 'conference', '2027-03-18T09:00:00Z', 249900, 250],
  ['MARATHON-2027', 'City Half Marathon', 'Central Park Start Line', 'sports', '2027-03-21T06:00:00Z', 75000, 3000],
  ['MACBETH-2027', 'Macbeth Under the Stars', 'Open Air Amphitheatre', 'theatre', '2027-03-27T19:30:00Z', 89900, 200],
  ['TENNIS-2027', 'Open Tennis Semi-Finals', 'Green Court Club', 'sports', '2027-04-02T11:00:00Z', 180000, 600],
  ['EDM-2027', 'Neon Nights EDM Festival', 'Riverside Grounds', 'concert', '2027-04-10T17:00:00Z', 249900, 2500],
];

/** The first sample events were priced in US cents; rows still at those prices move to rupees. */
const OLD_DOLLAR_PRICES: [code: string, oldCents: number, newPaise: number][] = [['SYMPH-2026', 8500, 250000], ['INDIE-2027', 1800, 79900], ['ROCK-2027', 4999, 149900], ['HOOPS-2027', 4000, 120000], ['JAZZ-2027', 3500, 99900], ['IMPROV-2027', 1200, 49900], ['UNPLUG-2027', 1500, 39900], ['AI-2027', 19900, 499900], ['CRICKET-2027', 3000, 100000], ['TECH-2027', 12900, 349900], ['LIONKING-2027', 9000, 299900], ['DERBY-2027', 6000, 150000], ['HAMLET-2027', 4500, 119900], ['DESIGN-2027', 9900, 249900], ['MARATHON-2027', 2000, 75000], ['MACBETH-2027', 3500, 89900], ['TENNIS-2027', 5500, 180000], ['EDM-2027', 7500, 249900]];

async function main(): Promise<void> {
  for (const [code, oldCents, newPaise] of OLD_DOLLAR_PRICES) {
    await pool.query('UPDATE events SET ticket_price_cents = $3, updated_at = now() WHERE upper(code) = upper($1) AND ticket_price_cents = $2', [code, oldCents, newPaise]);
  }
  let added = 0;
  for (const [code, name, venue, category, startsAt, pricePaise, seats] of EVENTS) {
    const result = await pool.query(
      `INSERT INTO events (code, name, venue, category, starts_at, ticket_price_cents, seats_available)
       SELECT $1::text, $2::text, $3::text, $4::event_category, $5::timestamptz, $6::integer, $7::integer
       WHERE NOT EXISTS (SELECT 1 FROM events WHERE upper(code) = upper($1))`,
      [code, name, venue, category, startsAt, pricePaise, seats],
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
