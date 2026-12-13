import type { Category, Event } from '../api/types';

/** Free-to-use photos from Unsplash (unsplash.com/license), one per type of event. */
const PHOTO_IDS: Record<Category, string> = {
  concert: 'photo-1470229722913-7c0e2dbbafd3',
  sports: 'photo-1574629810360-7efbbe195018',
  theatre: 'photo-1503095396549-807759245b35',
  conference: 'photo-1540575467063-178a50c2df87',
};

/** The photo for a type of event as a whole (its box and its page). */
export function categoryPhoto(category: Category, width = 900): string {
  return photoUrl(PHOTO_IDS[category], width);
}

const photoUrl = (id: string, width: number) => `https://images.unsplash.com/${id}?w=${width}&q=70&auto=format&fit=crop`;

/** Cover photos for events whose name says what they are (first match wins). */
const NAMED_PHOTOS: [RegExp, string][] = [
  [/jazz|sax/, 'photo-1415201364774-f6f0bb35f28f'],
  [/edm|neon|rave|dj/, 'photo-1514525253161-7a46d19cd819'],
  [/rock|guitar/, 'photo-1460723237483-7a6dc9d0b212'],
  [/symphony|orchestra|gala|opera/, 'photo-1516307365426-bea591f05011'],
  [/acoustic|unplugged|trumpet|brass/, 'photo-1511192336575-5a79af67a629'],
  [/indie|rooftop/, 'photo-1506157786151-b8491531f063'],
  [/cricket/, 'photo-1531415074968-036ba1b575da'],
  [/derby|football|soccer/, 'photo-1579952363873-27f3bade9f55'],
  [/basketball|hoops/, 'photo-1546519638-68e109498ffc'],
  [/marathon|run\b|race/, 'photo-1552674605-db6ffd4facb5'],
  [/tennis/, 'photo-1622279457486-62dcc4a431d6'],
  [/cycl|bike|tour/, 'photo-1517649763962-0c623066013b'],
  [/swim/, 'photo-1530549387789-4c1017266635'],
  [/athletic|sprint|track/, 'photo-1461896836934-ffe607ba8211'],
  [/hamlet/, 'photo-1580809361436-42a7ec204889'],
  [/macbeth|shakespeare/, 'photo-1514306191717-452ec28c7814'],
  [/musical|ballet|dance|lion king/, 'photo-1518834107812-67b0b7c58434'],
  [/improv|comedy|stand-?up/, 'photo-1475721027785-f74eccf877e2'],
  [/\bai\b|data|machine learning/, 'photo-1505373877841-8d25f7d46678'],
  [/design/, 'photo-1591115765373-5207764f72e7'],
  [/startup|founder|meetup/, 'photo-1515187029135-18ee286d815b'],
  [/summit|frontend|developer|tech/, 'photo-1544531586-fde5298cdd40'],
];

/** Other photos for each type, so events without a named match still look different. */
const MORE_PHOTOS: Record<Category, string[]> = {
  concert: ['photo-1429962714451-bb934ecdc4ec', 'photo-1459749411175-04bf5292ceea', 'photo-1501281668745-f7f57925c3b4', 'photo-1516450360452-9312f5e86fc7', 'photo-1524368535928-5b5e00ddc76b', 'photo-1540039155733-5bb30b53aa14', 'photo-1493225457124-a3eb161ffa5f'],
  sports: ['photo-1574629810360-7efbbe195018', 'photo-1461896836934-ffe607ba8211', 'photo-1517649763962-0c623066013b', 'photo-1530549387789-4c1017266635'],
  theatre: ['photo-1503095396549-807759245b35', 'photo-1507924538820-ede94a04019d', 'photo-1514306191717-452ec28c7814', 'photo-1580809361436-42a7ec204889'],
  conference: ['photo-1540575467063-178a50c2df87', 'photo-1511578314322-379afb476865', 'photo-1544531586-fde5298cdd40', 'photo-1505373877841-8d25f7d46678'],
};

/** A cover photo for one event: picked from its name, or else steadily from its type's set by its id. */
export function eventPhoto(event: Pick<Event, 'id' | 'name' | 'category'>, width = 900): string {
  const name = event.name.toLowerCase();
  const named = NAMED_PHOTOS.find(([pattern]) => pattern.test(name));
  if (named) return photoUrl(named[1], width);
  const pool = MORE_PHOTOS[event.category];
  const hash = [...event.id].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 0);
  return photoUrl(pool[hash % pool.length], width);
}

export const CATEGORY_TITLES: Record<Category, string> = {
  concert: 'Concerts',
  sports: 'Sports',
  theatre: 'Theatre',
  conference: 'Conferences',
};

/** One line under each type's name, on its box and its page. */
export const CATEGORY_BLURBS: Record<Category, string> = {
  concert: 'Live music, festivals and gigs',
  sports: 'Matches, finals and races',
  theatre: 'Plays, musicals and comedy',
  conference: 'Talks, summits and meetups',
};

/** A short line about what to expect, shown on the event page. */
export const CATEGORY_ABOUT: Record<Category, string> = {
  concert: 'A live music night. Doors open 45 minutes before the show. Arrive early for the best spots.',
  sports: 'Live sport in the stands. Gates open an hour before the start. Bring your ticket on your phone.',
  theatre: 'A live stage performance. Please be seated 15 minutes before curtain up; latecomers wait for a suitable break.',
  conference: 'Talks, workshops and networking. Check-in opens 30 minutes before the first session.',
};
