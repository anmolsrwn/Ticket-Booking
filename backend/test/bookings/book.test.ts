import request from 'supertest';
import { createApp } from '../../src/app';
import { pool } from '../../src/db/pool';
import { closeDatabase, resetDatabase } from '../helpers/db';
import { createUser, daysFromNow, insertEvent, seatsOf } from '../helpers/fixtures';

const app = createApp();
const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000';
let user: { id: string; auth: string };

beforeEach(async () => {
  await resetDatabase();
  user = await createUser();
});
afterAll(closeDatabase);

function book(eventId: string, body: object, auth = user.auth) {
  return request(app).post(`/api/events/${eventId}/book`).set('Authorization', auth).send(body);
}

describe('POST /api/events/:id/book', () => {
  it('requires a token', async () => {
    const eventId = await insertEvent();
    const response = await request(app).post(`/api/events/${eventId}/book`).send({ tickets: 1 });
    expect(response.status).toBe(401);
  });

  it('books tickets, reduces seats and returns the booking', async () => {
    const startsAt = daysFromNow(5);
    const eventId = await insertEvent({ code: 'ROCK', startsAt, ticketPriceCents: 2500, seatsAvailable: 10 });

    const response = await book(eventId, { tickets: 3 });

    expect(response.status).toBe(201);
    expect(response.body.booking).toEqual({
      id: expect.any(String),
      tickets: 3,
      unitPriceCents: 2500,
      totalPriceCents: 7500,
      status: 'confirmed',
      bookedAt: expect.any(String),
      cancelledAt: null,
      canCancel: true,
      attendee: null,
      event: {
        id: eventId,
        code: 'ROCK',
        name: 'Rock Night',
        venue: 'City Arena',
        category: 'concert',
        startsAt,
      },
    });
    expect(await seatsOf(eventId)).toBe(7);
  });

  it('stores the booking with the user, event and booking time', async () => {
    const eventId = await insertEvent({ seatsAvailable: 10 });

    await book(eventId, { tickets: 2 });

    const { rows } = await pool.query('SELECT user_id, event_id, tickets, booked_at FROM bookings');
    expect(rows).toEqual([
      { user_id: user.id, event_id: eventId, tickets: 2, booked_at: expect.any(Date) },
    ]);
  });

  it('allows booking exactly the remaining seats, leaving the event sold out', async () => {
    const eventId = await insertEvent({ seatsAvailable: 4 });

    const response = await book(eventId, { tickets: 4 });

    expect(response.status).toBe(201);
    expect(await seatsOf(eventId)).toBe(0);
  });

  it('lets admins book like any user', async () => {
    const admin = await createUser('admin');
    const eventId = await insertEvent();

    const response = await book(eventId, { tickets: 1 }, admin.auth);

    expect(response.status).toBe(201);
  });

  describe('invalid ticket counts', () => {
    it.each([
      ['zero', 0],
      ['a negative number', -2],
      ['a fraction', 2.5],
      ['a numeric string', '2'],
      ['a word', 'two'],
      ['null', null],
      ['a missing value', undefined],
    ])('rejects %s and leaves seats unchanged', async (_label, tickets) => {
      const eventId = await insertEvent({ seatsAvailable: 10 });

      const response = await book(eventId, { tickets });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
      expect(response.body.error.details).toEqual(
        expect.arrayContaining([expect.objectContaining({ field: 'tickets' })]),
      );
      expect(await seatsOf(eventId)).toBe(10);
    });

    it('rejects more tickets than seats available and leaves seats unchanged', async () => {
      const eventId = await insertEvent({ seatsAvailable: 3 });

      const response = await book(eventId, { tickets: 4 });

      expect(response.status).toBe(409);
      expect(response.body.error.code).toBe('INSUFFICIENT_SEATS');
      expect(await seatsOf(eventId)).toBe(3);
    });

    it('rejects any booking for a sold out event', async () => {
      const eventId = await insertEvent({ seatsAvailable: 0 });

      const response = await book(eventId, { tickets: 1 });

      expect(response.status).toBe(409);
      expect(response.body.error.code).toBe('INSUFFICIENT_SEATS');
    });
  });

  it('rejects an event that has already started and leaves seats unchanged', async () => {
    const eventId = await insertEvent({ startsAt: daysFromNow(-1), seatsAvailable: 10 });

    const response = await book(eventId, { tickets: 1 });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('EVENT_ALREADY_STARTED');
    expect(await seatsOf(eventId)).toBe(10);
  });

  it('reports a started event before checking seats', async () => {
    const eventId = await insertEvent({ startsAt: daysFromNow(-1), seatsAvailable: 0 });

    const response = await book(eventId, { tickets: 1 });

    expect(response.body.error.code).toBe('EVENT_ALREADY_STARTED');
  });

  it.each([
    ['an unknown event', UNKNOWN_ID],
    ['a malformed id', 'not-a-uuid'],
  ])('answers 404 for %s', async (_label, eventId) => {
    const response = await book(eventId, { tickets: 1 });

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('EVENT_NOT_FOUND');
  });

  it('validates the ticket count before looking up the event', async () => {
    const response = await book(UNKNOWN_ID, { tickets: 0 });

    expect(response.status).toBe(400);
  });

  describe('price snapshot', () => {
    it('keeps the price paid when the admin later changes the ticket price', async () => {
      const admin = await createUser('admin');
      const startsAt = daysFromNow(5);
      const eventId = await insertEvent({ code: 'SNAP', startsAt, ticketPriceCents: 1000 });
      await book(eventId, { tickets: 2 });

      await request(app)
        .put(`/api/events/${eventId}`)
        .set('Authorization', admin.auth)
        .send({
          code: 'SNAP', name: 'Rock Night', venue: 'City Arena', category: 'concert',
          startsAt, ticketPriceCents: 9999, seatsAvailable: 98,
        });
      const mine = await request(app).get('/api/bookings/me').set('Authorization', user.auth);

      expect(mine.body.bookings[0]).toMatchObject({ unitPriceCents: 1000, totalPriceCents: 2000 });
    });
  });

  describe('concurrency', () => {
    it('never oversells when many requests race for the last seats', async () => {
      const eventId = await insertEvent({ seatsAvailable: 5 });
      const buyers = await Promise.all(Array.from({ length: 10 }, () => createUser()));

      const responses = await Promise.all(buyers.map((buyer) => book(eventId, { tickets: 1 }, buyer.auth)));

      const statuses = responses.map((response) => response.status);
      expect(statuses.filter((status) => status === 201)).toHaveLength(5);
      expect(statuses.filter((status) => status === 409)).toHaveLength(5);
      expect(await seatsOf(eventId)).toBe(0);
      const { rows } = await pool.query('SELECT sum(tickets)::int AS sold FROM bookings');
      expect(rows[0].sold).toBe(5);
    });
  });
});

describe('POST /api/events/:id/book with attendee details', () => {
  const attendee = { name: 'Asha Rao', email: 'asha@example.com', phone: '+91 98765 43210' };

  it('saves the attendee name, email and phone with the booking and returns them', async () => {
    const eventId = await insertEvent({ seatsAvailable: 10 });

    const response = await book(eventId, { tickets: 2, attendee });

    expect(response.status).toBe(201);
    expect(response.body.booking.attendee).toEqual(attendee);
    const { rows } = await pool.query('SELECT attendee_name, attendee_email, attendee_phone FROM bookings');
    expect(rows).toEqual([{ attendee_name: 'Asha Rao', attendee_email: 'asha@example.com', attendee_phone: '+91 98765 43210' }]);
  });

  it('trims the details and stores the email in lowercase', async () => {
    const eventId = await insertEvent();

    const response = await book(eventId, {
      tickets: 1,
      attendee: { name: '  Asha Rao ', email: ' Asha@Example.COM ', phone: ' 9876543210 ' },
    });

    expect(response.status).toBe(201);
    expect(response.body.booking.attendee).toEqual({ name: 'Asha Rao', email: 'asha@example.com', phone: '9876543210' });
  });

  it('shows the attendee in My bookings', async () => {
    const eventId = await insertEvent();
    await book(eventId, { tickets: 1, attendee });

    const response = await request(app).get('/api/bookings/me').set('Authorization', user.auth);

    expect(response.body.bookings[0].attendee).toEqual(attendee);
  });

  it.each([
    ['a blank name', { ...attendee, name: '   ' }, 'attendee.name'],
    ['a name over 100 characters', { ...attendee, name: 'a'.repeat(101) }, 'attendee.name'],
    ['a bad email', { ...attendee, email: 'not-an-email' }, 'attendee.email'],
    ['a phone with letters', { ...attendee, phone: '98765abcde' }, 'attendee.phone'],
    ['a phone that is too short', { ...attendee, phone: '12345' }, 'attendee.phone'],
    ['a missing phone', { name: attendee.name, email: attendee.email }, 'attendee.phone'],
  ])('rejects %s and leaves seats unchanged', async (_label, details, field) => {
    const eventId = await insertEvent({ seatsAvailable: 10 });

    const response = await book(eventId, { tickets: 1, attendee: details });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details).toEqual(expect.arrayContaining([expect.objectContaining({ field })]));
    expect(await seatsOf(eventId)).toBe(10);
  });
});
