import request from 'supertest';
import { createApp } from '../../src/app';
import { signToken } from '../../src/auth/tokens';
import { pool } from '../../src/db/pool';
import { closeDatabase, resetDatabase } from '../helpers/db';
import { createUser, insertEvent, seatsOf } from '../helpers/fixtures';

const app = createApp();

beforeEach(resetDatabase);
afterAll(closeDatabase);

function book(eventId: string, tickets: number, auth: string) {
  return request(app).post(`/api/events/${eventId}/book`).set('Authorization', auth).send({ tickets });
}

describe('tokens that point at no usable user', () => {
  it('rejects a token whose user id is not a UUID with 401, not 500', async () => {
    const eventId = await insertEvent();
    const token = signToken({ id: 'not-a-uuid', role: 'user' });

    const response = await book(eventId, 1, `Bearer ${token}`);

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHENTICATED');
    expect(await seatsOf(eventId)).toBe(100);
  });

  it('rejects a valid token for a user that no longer exists with 401 and keeps the seats', async () => {
    const eventId = await insertEvent();
    const ghost = await createUser();
    await pool.query('DELETE FROM users WHERE id = $1', [ghost.id]);

    const response = await book(eventId, 2, ghost.auth);

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHENTICATED');
    expect(await seatsOf(eventId)).toBe(100);
  });
});
