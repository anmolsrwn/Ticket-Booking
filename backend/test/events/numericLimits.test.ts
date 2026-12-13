import request from 'supertest';
import { createApp } from '../../src/app';
import { closeDatabase, resetDatabase } from '../helpers/db';
import { createUser, eventBody, insertEvent, seatsOf } from '../helpers/fixtures';

/** Postgres INTEGER holds at most 2,147,483,647; anything larger must be a 400, never a 500. */
const TOO_BIG = 3_000_000_000;

const app = createApp();
let admin: { auth: string };
let user: { auth: string };

beforeEach(async () => {
  await resetDatabase();
  admin = await createUser('admin');
  user = await createUser();
});
afterAll(closeDatabase);

describe('numbers too large for the database', () => {
  it.each(['ticketPriceCents', 'seatsAvailable'])('rejects a %s above the integer limit when creating', async (field) => {
    const response = await request(app)
      .post('/api/events')
      .set('Authorization', admin.auth)
      .send(eventBody({ [field]: TOO_BIG }));

    expect(response.status).toBe(400);
    expect(response.body.error.details).toEqual(expect.arrayContaining([expect.objectContaining({ field })]));
  });

  it('rejects a ticket count above the integer limit and leaves seats unchanged', async () => {
    const eventId = await insertEvent({ seatsAvailable: 10 });

    const response = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', user.auth)
      .send({ tickets: TOO_BIG });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(await seatsOf(eventId)).toBe(10);
  });

  it('accepts the largest allowed values', async () => {
    const response = await request(app)
      .post('/api/events')
      .set('Authorization', admin.auth)
      .send(eventBody({ ticketPriceCents: 2_147_483_647, seatsAvailable: 2_147_483_647 }));

    expect(response.status).toBe(201);
  });
});
