import request from 'supertest';
import { createApp } from '../../src/app';
import { pool } from '../../src/db/pool';
import { closeDatabase, resetDatabase } from '../helpers/db';
import { createUser, eventBody, insertEvent, seatsOf } from '../helpers/fixtures';

const app = createApp();

beforeEach(resetDatabase);
afterAll(closeDatabase);

function book(eventId: string, tickets: number, auth: string) {
  return request(app).post(`/api/events/${eventId}/book`).set('Authorization', auth).send({ tickets });
}

function cancel(bookingId: string, auth: string) {
  return request(app).post(`/api/bookings/${bookingId}/cancel`).set('Authorization', auth);
}

describe('two requests racing for the last seats', () => {
  it.each([1, 2, 3, 4, 5])('lets exactly one of two 2-ticket requests win 3 remaining seats (run %i)', async () => {
    const eventId = await insertEvent({ seatsAvailable: 3 });
    const [alice, bob] = await Promise.all([createUser(), createUser()]);

    const responses = await Promise.all([book(eventId, 2, alice.auth), book(eventId, 2, bob.auth)]);

    expect(responses.map((r) => r.status).sort()).toEqual([201, 409]);
    const loser = responses.find((r) => r.status === 409)!;
    expect(loser.body.error.code).toBe('INSUFFICIENT_SEATS');
    expect(await seatsOf(eventId)).toBe(1);
  });

  it('lets only one of two requests for exactly all remaining seats succeed', async () => {
    const eventId = await insertEvent({ seatsAvailable: 4 });
    const [alice, bob] = await Promise.all([createUser(), createUser()]);

    const responses = await Promise.all([book(eventId, 4, alice.auth), book(eventId, 4, bob.auth)]);

    expect(responses.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await seatsOf(eventId)).toBe(0);
    const { rows } = await pool.query("SELECT count(*)::int AS n FROM bookings WHERE status = 'confirmed'");
    expect(rows[0].n).toBe(1);
  });
});

describe('invalid ids never cause a 500', () => {
  const badIds = [
    'not-a-uuid',
    '123',
    "1' OR '1'='1",
    '00000000-0000-4000-8000-00000000000g',
    '00000000-0000-4000-8000-000000000000-extra',
    'x'.repeat(500),
  ];

  let admin: { auth: string };
  let user: { auth: string };

  beforeEach(async () => {
    admin = await createUser('admin');
    user = await createUser();
  });

  describe.each(badIds)('id %p', (rawId) => {
    const id = encodeURIComponent(rawId);

    it('PUT /api/events/:id answers 404 EVENT_NOT_FOUND', async () => {
      const response = await request(app).put(`/api/events/${id}`).set('Authorization', admin.auth).send(eventBody());
      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe('EVENT_NOT_FOUND');
    });

    it('DELETE /api/events/:id answers 404 EVENT_NOT_FOUND', async () => {
      const response = await request(app).delete(`/api/events/${id}`).set('Authorization', admin.auth);
      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe('EVENT_NOT_FOUND');
    });

    it('POST /api/events/:id/add-seats answers 404 EVENT_NOT_FOUND', async () => {
      const response = await request(app)
        .post(`/api/events/${id}/add-seats`)
        .set('Authorization', admin.auth)
        .send({ seats: 5 });
      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe('EVENT_NOT_FOUND');
    });

    it('POST /api/events/:id/book answers 404 EVENT_NOT_FOUND', async () => {
      const response = await book(id, 1, user.auth);
      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe('EVENT_NOT_FOUND');
    });

    it('POST /api/bookings/:id/cancel answers 404 BOOKING_NOT_FOUND', async () => {
      const response = await cancel(id, user.auth);
      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe('BOOKING_NOT_FOUND');
    });
  });

  it('still validates the body before the id (400 beats 404)', async () => {
    const response = await book('not-a-uuid', 0, user.auth);
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('cancelled seats go back on sale', () => {
  it('lets another user book seats freed by a cancellation on a sold out event', async () => {
    const eventId = await insertEvent({ seatsAvailable: 2 });
    const [alice, bob] = await Promise.all([createUser(), createUser()]);
    const first = await book(eventId, 2, alice.auth);
    expect((await book(eventId, 1, bob.auth)).status).toBe(409);

    await cancel(first.body.booking.id, alice.auth);
    const second = await book(eventId, 2, bob.auth);

    expect(second.status).toBe(201);
    expect(await seatsOf(eventId)).toBe(0);
  });

  it('lets the same user book again after cancelling', async () => {
    const eventId = await insertEvent({ seatsAvailable: 3 });
    const alice = await createUser();
    const first = await book(eventId, 3, alice.auth);

    await cancel(first.body.booking.id, alice.auth);
    const again = await book(eventId, 3, alice.auth);

    expect(again.status).toBe(201);
    expect(again.body.booking.id).not.toBe(first.body.booking.id);
    const mine = await request(app).get('/api/bookings/me').set('Authorization', alice.auth);
    expect(mine.body.bookings.map((b: { status: string }) => b.status).sort()).toEqual(['cancelled', 'confirmed']);
  });

  it('only frees the cancelled booking\'s tickets, not other bookings\'', async () => {
    const eventId = await insertEvent({ seatsAvailable: 10 });
    const [alice, bob] = await Promise.all([createUser(), createUser()]);
    const aliceBooking = await book(eventId, 4, alice.auth);
    await book(eventId, 6, bob.auth);

    await cancel(aliceBooking.body.booking.id, alice.auth);

    expect(await seatsOf(eventId)).toBe(4);
  });
});
