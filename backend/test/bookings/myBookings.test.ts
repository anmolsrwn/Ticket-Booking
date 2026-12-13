import request from 'supertest';
import { createApp } from '../../src/app';
import { pool } from '../../src/db/pool';
import { closeDatabase, resetDatabase } from '../helpers/db';
import { createUser, daysFromNow, insertBooking, insertEvent } from '../helpers/fixtures';

const app = createApp();

beforeEach(resetDatabase);
afterAll(closeDatabase);

describe('GET /api/bookings/me', () => {
  it('requires a token', async () => {
    const response = await request(app).get('/api/bookings/me');
    expect(response.status).toBe(401);
  });

  it("returns only the caller's bookings, newest first, cancelled included", async () => {
    const me = await createUser();
    const someoneElse = await createUser();
    const eventId = await insertEvent({ code: 'MINE' });
    const first = await insertBooking({ userId: me.id, eventId, status: 'cancelled' });
    const second = await insertBooking({ userId: me.id, eventId, tickets: 2 });
    await insertBooking({ userId: someoneElse.id, eventId });
    await pool.query("UPDATE bookings SET booked_at = now() - interval '1 hour' WHERE id = $1", [first]);

    const response = await request(app).get('/api/bookings/me').set('Authorization', me.auth);

    expect(response.status).toBe(200);
    expect(response.body.bookings.map((b: { id: string }) => b.id)).toEqual([second, first]);
    expect(response.body.bookings[1]).toMatchObject({ status: 'cancelled', cancelledAt: expect.any(String) });
  });

  it('marks only confirmed bookings for events that have not started as cancellable', async () => {
    const me = await createUser();
    const upcoming = await insertEvent({ code: 'UPCOMING' });
    const started = await insertEvent({ code: 'STARTED', startsAt: daysFromNow(-1) });
    await insertBooking({ userId: me.id, eventId: upcoming });
    await insertBooking({ userId: me.id, eventId: upcoming, status: 'cancelled' });
    await insertBooking({ userId: me.id, eventId: started });

    const response = await request(app).get('/api/bookings/me').set('Authorization', me.auth);

    const summary = response.body.bookings.map((b: { event: { code: string }; status: string; canCancel: boolean }) =>
      `${b.event.code}:${b.status}:${b.canCancel}`);
    expect(summary.sort()).toEqual([
      'STARTED:confirmed:false',
      'UPCOMING:cancelled:false',
      'UPCOMING:confirmed:true',
    ]);
  });
});
