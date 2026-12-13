import request from 'supertest';
import { createApp } from '../../src/app';
import { closeDatabase, resetDatabase } from '../helpers/db';
import { createUser, daysFromNow, insertBooking, insertEvent, seatsOf } from '../helpers/fixtures';

const app = createApp();
const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000';
let owner: { id: string; auth: string };

beforeEach(async () => {
  await resetDatabase();
  owner = await createUser();
});
afterAll(closeDatabase);

function cancel(bookingId: string, auth = owner.auth) {
  return request(app).post(`/api/bookings/${bookingId}/cancel`).set('Authorization', auth);
}

/** Books through the API so seats are really taken. */
async function bookThroughApi(eventId: string, tickets: number): Promise<string> {
  const response = await request(app)
    .post(`/api/events/${eventId}/book`)
    .set('Authorization', owner.auth)
    .send({ tickets });
  return response.body.booking.id;
}

describe('POST /api/bookings/:id/cancel', () => {
  it('requires a token', async () => {
    const response = await request(app).post(`/api/bookings/${UNKNOWN_ID}/cancel`);
    expect(response.status).toBe(401);
  });

  it('cancels the booking and returns its tickets to the event', async () => {
    const eventId = await insertEvent({ seatsAvailable: 10 });
    const bookingId = await bookThroughApi(eventId, 3);

    const response = await cancel(bookingId);

    expect(response.status).toBe(200);
    expect(response.body.booking).toMatchObject({
      id: bookingId,
      status: 'cancelled',
      cancelledAt: expect.any(String),
      canCancel: false,
    });
    expect(await seatsOf(eventId)).toBe(10);
  });

  it('cannot cancel the same booking twice, and seats are only returned once', async () => {
    const eventId = await insertEvent({ seatsAvailable: 10 });
    const bookingId = await bookThroughApi(eventId, 3);
    await cancel(bookingId);

    const response = await cancel(bookingId);

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('BOOKING_ALREADY_CANCELLED');
    expect(await seatsOf(eventId)).toBe(10);
  });

  it('returns seats only once when two cancel requests race', async () => {
    const eventId = await insertEvent({ seatsAvailable: 10 });
    const bookingId = await bookThroughApi(eventId, 4);

    const responses = await Promise.all([cancel(bookingId), cancel(bookingId), cancel(bookingId)]);

    expect(responses.map((r) => r.status).sort()).toEqual([200, 409, 409]);
    expect(await seatsOf(eventId)).toBe(10);
  });

  it("forbids cancelling another user's booking", async () => {
    const eventId = await insertEvent({ seatsAvailable: 10 });
    const bookingId = await bookThroughApi(eventId, 2);
    const stranger = await createUser();

    const response = await cancel(bookingId, stranger.auth);

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('NOT_BOOKING_OWNER');
    expect(await seatsOf(eventId)).toBe(8);
  });

  it("forbids even an admin from cancelling someone else's booking", async () => {
    const eventId = await insertEvent({ seatsAvailable: 10 });
    const bookingId = await bookThroughApi(eventId, 2);
    const admin = await createUser('admin');

    const response = await cancel(bookingId, admin.auth);

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('NOT_BOOKING_OWNER');
  });

  it('cannot cancel once the event has started', async () => {
    const eventId = await insertEvent({ startsAt: daysFromNow(-1), seatsAvailable: 5 });
    const bookingId = await insertBooking({ userId: owner.id, eventId, tickets: 2 });

    const response = await cancel(bookingId);

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('EVENT_ALREADY_STARTED');
    expect(await seatsOf(eventId)).toBe(5);
  });

  it.each([
    ['an unknown booking', UNKNOWN_ID],
    ['a malformed id', 'not-a-uuid'],
  ])('answers 404 for %s', async (_label, bookingId) => {
    const response = await cancel(bookingId);

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('BOOKING_NOT_FOUND');
  });
});
