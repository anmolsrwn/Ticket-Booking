import request from 'supertest';
import { createApp } from '../../src/app';
import { closeDatabase, resetDatabase } from '../helpers/db';
import {
  createUser,
  daysFromNow,
  eventBody,
  insertBooking,
  insertEvent,
  seatsOf,
} from '../helpers/fixtures';

const app = createApp();
const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000';

let admin: { id: string; auth: string };
let user: { id: string; auth: string };

beforeEach(async () => {
  await resetDatabase();
  admin = await createUser('admin');
  user = await createUser('user');
});
afterAll(closeDatabase);

function createEvent(body: object, auth = admin.auth) {
  return request(app).post('/api/events').set('Authorization', auth).send(body);
}

describe('access control', () => {
  it('requires a token to list events', async () => {
    const response = await request(app).get('/api/events');
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHENTICATED');
  });

  it.each([
    ['post', '/api/events'],
    ['put', `/api/events/${UNKNOWN_ID}`],
    ['delete', `/api/events/${UNKNOWN_ID}`],
    ['post', `/api/events/${UNKNOWN_ID}/add-seats`],
  ] as const)('forbids a regular user from %s %s', async (method, path) => {
    const response = await request(app)[method](path).set('Authorization', user.auth).send({});
    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('FORBIDDEN');
  });
});

describe('POST /api/events', () => {
  it('creates an event and returns it with an uppercase code', async () => {
    const body = eventBody({ code: 'rock-2030' });

    const response = await createEvent(body);

    expect(response.status).toBe(201);
    expect(response.body.event).toEqual({
      id: expect.any(String),
      code: 'ROCK-2030',
      name: body.name,
      venue: body.venue,
      category: body.category,
      startsAt: body.startsAt,
      ticketPriceCents: body.ticketPriceCents,
      seatsAvailable: body.seatsAvailable,
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    });
  });

  it('rejects an event code that already exists, ignoring case', async () => {
    await createEvent(eventBody({ code: 'ROCK-1' }));

    const response = await createEvent(eventBody({ code: 'rock-1' }));

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('EVENT_CODE_TAKEN');
  });

  it.each([
    ['a start time in the past', { startsAt: daysFromNow(-1) }, 'startsAt'],
    ['a negative price', { ticketPriceCents: -1 }, 'ticketPriceCents'],
    ['a fractional price', { ticketPriceCents: 10.5 }, 'ticketPriceCents'],
    ['negative seats', { seatsAvailable: -5 }, 'seatsAvailable'],
    ['seats as a string', { seatsAvailable: '10' }, 'seatsAvailable'],
    ['an unknown category', { category: 'opera' }, 'category'],
    ['a code with spaces', { code: 'ROCK 1' }, 'code'],
    ['a code longer than 20 characters', { code: 'A'.repeat(21) }, 'code'],
    ['an empty name', { name: '  ' }, 'name'],
    ['a missing venue', { venue: undefined }, 'venue'],
  ])('rejects %s', async (_label, overrides, field) => {
    const response = await createEvent(eventBody(overrides));

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details).toEqual(
      expect.arrayContaining([expect.objectContaining({ field })]),
    );
  });
});

describe('GET /api/events', () => {
  it('lists only upcoming events, soonest first', async () => {
    await insertEvent({ code: 'PAST', startsAt: daysFromNow(-1) });
    await insertEvent({ code: 'LATER', startsAt: daysFromNow(30) });
    await insertEvent({ code: 'SOON', startsAt: daysFromNow(2) });

    const response = await request(app).get('/api/events').set('Authorization', user.auth);

    expect(response.status).toBe(200);
    expect(response.body.events.map((e: { code: string }) => e.code)).toEqual(['SOON', 'LATER']);
  });

  it('includes sold out events', async () => {
    await insertEvent({ code: 'SOLD-OUT', seatsAvailable: 0 });

    const response = await request(app).get('/api/events').set('Authorization', user.auth);

    expect(response.body.events).toHaveLength(1);
  });
});

describe('GET /api/events/:id', () => {
  it('returns one event, for any logged in user', async () => {
    const startsAt = daysFromNow(3);
    const id = await insertEvent({ code: 'ROCK', startsAt, seatsAvailable: 12 });

    const response = await request(app).get(`/api/events/${id}`).set('Authorization', user.auth);

    expect(response.status).toBe(200);
    expect(response.body.event).toMatchObject({ id, code: 'ROCK', name: 'Rock Night', startsAt, seatsAvailable: 12 });
  });

  it('also returns an event that has already started, so its page can say so', async () => {
    const id = await insertEvent({ code: 'PAST', startsAt: daysFromNow(-1) });

    const response = await request(app).get(`/api/events/${id}`).set('Authorization', user.auth);

    expect(response.status).toBe(200);
    expect(response.body.event.code).toBe('PAST');
  });

  it.each([['an unknown id', UNKNOWN_ID], ['a malformed id', 'not-a-uuid']])('answers 404 for %s', async (_label, id) => {
    const response = await request(app).get(`/api/events/${id}`).set('Authorization', user.auth);

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('EVENT_NOT_FOUND');
  });

  it('requires a token', async () => {
    const id = await insertEvent();
    expect((await request(app).get(`/api/events/${id}`)).status).toBe(401);
  });
});

describe('PUT /api/events/:id', () => {
  function updateEvent(id: string, body: object, auth = admin.auth) {
    return request(app).put(`/api/events/${id}`).set('Authorization', auth).send(body);
  }

  it('replaces every field of the event', async () => {
    const id = await insertEvent({ code: 'OLD' });
    const body = eventBody({ code: 'NEW', name: 'Jazz Evening', category: 'theatre', seatsAvailable: 5 });

    const response = await updateEvent(id, body);

    expect(response.status).toBe(200);
    expect(response.body.event).toMatchObject({ id, ...body });
  });

  it('allows the event to keep its own code', async () => {
    const id = await insertEvent({ code: 'KEEP-ME' });

    const response = await updateEvent(id, eventBody({ code: 'keep-me' }));

    expect(response.status).toBe(200);
    expect(response.body.event.code).toBe('KEEP-ME');
  });

  it("rejects taking another event's code", async () => {
    await insertEvent({ code: 'TAKEN' });
    const id = await insertEvent({ code: 'MINE' });

    const response = await updateEvent(id, eventBody({ code: 'taken' }));

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('EVENT_CODE_TAKEN');
  });

  it('requires every field (full replace)', async () => {
    const id = await insertEvent();

    const response = await updateEvent(id, { name: 'Only a name' });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it.each([
    ['an unknown id', UNKNOWN_ID],
    ['a malformed id', 'not-a-uuid'],
  ])('answers 404 for %s', async (_label, id) => {
    const response = await updateEvent(id, eventBody());

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('EVENT_NOT_FOUND');
  });
});

describe('DELETE /api/events/:id', () => {
  function deleteEvent(id: string) {
    return request(app).delete(`/api/events/${id}`).set('Authorization', admin.auth);
  }

  it('deletes an event without bookings', async () => {
    const id = await insertEvent();

    const response = await deleteEvent(id);

    expect(response.status).toBe(204);
    const list = await request(app).get('/api/events').set('Authorization', user.auth);
    expect(list.body.events).toHaveLength(0);
  });

  it('is blocked while the event has confirmed bookings', async () => {
    const id = await insertEvent();
    await insertBooking({ userId: user.id, eventId: id, status: 'confirmed' });

    const response = await deleteEvent(id);

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('EVENT_HAS_BOOKINGS');
    expect(await seatsOf(id)).toBeDefined();
  });

  it('is allowed when every booking is cancelled', async () => {
    const id = await insertEvent();
    await insertBooking({ userId: user.id, eventId: id, status: 'cancelled' });

    const response = await deleteEvent(id);

    expect(response.status).toBe(204);
  });

  it('answers 404 for an unknown event', async () => {
    const response = await deleteEvent(UNKNOWN_ID);

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('EVENT_NOT_FOUND');
  });
});

describe('POST /api/events/:id/add-seats', () => {
  function addSeats(id: string, body: object) {
    return request(app).post(`/api/events/${id}/add-seats`).set('Authorization', admin.auth).send(body);
  }

  it('adds seats to the event', async () => {
    const id = await insertEvent({ seatsAvailable: 10 });

    const response = await addSeats(id, { seats: 50 });

    expect(response.status).toBe(200);
    expect(response.body.event.seatsAvailable).toBe(60);
    expect(await seatsOf(id)).toBe(60);
  });

  it.each([
    ['zero', 0],
    ['a negative number', -1],
    ['a fraction', 2.5],
    ['a numeric string', '5'],
    ['more than 100000', 100001],
    ['a missing value', undefined],
  ])('rejects %s and leaves seats unchanged', async (_label, seats) => {
    const id = await insertEvent({ seatsAvailable: 10 });

    const response = await addSeats(id, { seats });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(await seatsOf(id)).toBe(10);
  });

  it('rejects an event that has already started', async () => {
    const id = await insertEvent({ startsAt: daysFromNow(-1), seatsAvailable: 10 });

    const response = await addSeats(id, { seats: 5 });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('EVENT_ALREADY_STARTED');
    expect(await seatsOf(id)).toBe(10);
  });

  it('answers 404 for an unknown event', async () => {
    const response = await addSeats(UNKNOWN_ID, { seats: 5 });

    expect(response.status).toBe(404);
  });
});
