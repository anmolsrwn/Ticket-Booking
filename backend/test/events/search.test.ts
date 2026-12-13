import request from 'supertest';
import { createApp } from '../../src/app';
import { closeDatabase, resetDatabase } from '../helpers/db';
import { createUser, daysFromNow, insertEvent } from '../helpers/fixtures';

const app = createApp();
let auth: string;

/** Runs a search and returns the matching event codes in response order. */
async function searchCodes(query: Record<string, string>): Promise<string[]> {
  const response = await request(app).get('/api/events/search').query(query).set('Authorization', auth);
  expect(response.status).toBe(200);
  return response.body.events.map((event: { code: string }) => event.code);
}

beforeAll(async () => {
  await resetDatabase();
  auth = (await createUser()).auth;

  await insertEvent({
    code: 'ROCK', name: 'Rock Night', venue: 'City Arena', category: 'concert',
    startsAt: '2030-03-01T19:00:00.000Z', ticketPriceCents: 5000,
  });
  await insertEvent({
    code: 'DEVCONF', name: 'Dev Conference', venue: 'Expo Centre', category: 'conference',
    startsAt: '2030-03-10T09:00:00.000Z', ticketPriceCents: 20000,
  });
  await insertEvent({
    code: 'DERBY', name: 'City Derby', venue: 'National Stadium', category: 'sports',
    startsAt: '2030-04-01T15:00:00.000Z', ticketPriceCents: 3000,
  });
  await insertEvent({
    code: 'HAMLET', name: 'Hamlet', venue: 'Royal Theatre', category: 'theatre',
    startsAt: '2030-05-01T18:00:00.000Z', ticketPriceCents: 7500,
  });
  await insertEvent({
    code: 'OLD-ROCK', name: 'Rock Night Classic', venue: 'City Arena', category: 'concert',
    startsAt: daysFromNow(-3), ticketPriceCents: 5000,
  });
});
afterAll(closeDatabase);

describe('GET /api/events/search with q (one search box)', () => {
  it.each([
    ['a word in the name', 'hamlet', ['HAMLET']],
    ['part of the venue', 'expo', ['DEVCONF']],
    ['a category', 'sports', ['DERBY']],
    ['a category inside other words', 'theatre shows', ['HAMLET']],
    ['the plural of a category', 'concerts', ['ROCK']],
    ['text shared by a name and a venue', 'city', ['ROCK', 'DERBY']],
  ])('finds events by %s', async (_label, q, codes) => {
    expect(await searchCodes({ q })).toEqual(codes);
  });

  it('matches nothing for unknown text', async () => {
    expect(await searchCodes({ q: 'opera' })).toEqual([]);
  });

  it('combines with the other filters', async () => {
    expect(await searchCodes({ q: 'city', maxPrice: '4000' })).toEqual(['DERBY']);
  });
});

describe('GET /api/events/search', () => {
  it('requires a token', async () => {
    const response = await request(app).get('/api/events/search');
    expect(response.status).toBe(401);
  });

  it('returns every upcoming event, soonest first, when no filter is given', async () => {
    expect(await searchCodes({})).toEqual(['ROCK', 'DEVCONF', 'DERBY', 'HAMLET']);
  });

  it('matches part of the name, ignoring case, and never returns past events', async () => {
    expect(await searchCodes({ name: 'rOcK' })).toEqual(['ROCK']);
  });

  it('matches part of the venue, ignoring case', async () => {
    expect(await searchCodes({ venue: 'stadium' })).toEqual(['DERBY']);
  });

  it('filters by category', async () => {
    expect(await searchCodes({ category: 'theatre' })).toEqual(['HAMLET']);
  });

  it('filters by an inclusive date range, with a date-only "to" covering that whole day', async () => {
    expect(await searchCodes({ from: '2030-03-01', to: '2030-03-10' })).toEqual(['ROCK', 'DEVCONF']);
  });

  it('accepts full datetimes as range bounds', async () => {
    expect(await searchCodes({ from: '2030-03-01T19:00:01.000Z' })).toEqual(['DEVCONF', 'DERBY', 'HAMLET']);
  });

  it('treats a full datetime "to" as an exact inclusive bound', async () => {
    expect(await searchCodes({ to: '2030-03-10T09:00:00.000Z' })).toEqual(['ROCK', 'DEVCONF']);
    expect(await searchCodes({ to: '2030-03-10T08:59:59.999Z' })).toEqual(['ROCK']);
  });

  it('filters by an inclusive price range in cents', async () => {
    expect(await searchCodes({ minPrice: '5000', maxPrice: '7500' })).toEqual(['ROCK', 'HAMLET']);
  });

  it('combines filters', async () => {
    expect(await searchCodes({ category: 'concert', venue: 'arena', maxPrice: '5000' })).toEqual(['ROCK']);
  });

  it('matches % and _ literally instead of as wildcards', async () => {
    expect(await searchCodes({ name: '%' })).toEqual([]);
    expect(await searchCodes({ name: 'R_ck' })).toEqual([]);
  });

  it('returns an empty list when nothing matches', async () => {
    expect(await searchCodes({ name: 'opera' })).toEqual([]);
  });

  it.each([
    ['an unknown category', { category: 'opera' }],
    ['an invalid date', { from: 'next tuesday' }],
    ['"from" after "to"', { from: '2030-05-01', to: '2030-03-01' }],
    ['a negative price', { minPrice: '-1' }],
    ['a price that is not whole cents', { maxPrice: '49.99' }],
    ['minPrice above maxPrice', { minPrice: '9000', maxPrice: '1000' }],
  ])('rejects %s', async (_label, query) => {
    const response = await request(app).get('/api/events/search').query(query).set('Authorization', auth);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });
});
