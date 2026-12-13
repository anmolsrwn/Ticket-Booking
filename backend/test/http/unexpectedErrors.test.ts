import express from 'express';
import request from 'supertest';
import { createApp } from '../../src/app';
import { bookingRepository } from '../../src/bookings/bookingRepository';
import { eventRepository } from '../../src/events/eventRepository';
import { currentUser } from '../../src/http/authMiddleware';
import { errorHandler } from '../../src/http/errors';
import { closeDatabase, resetDatabase } from '../helpers/db';
import { createUser, eventBody } from '../helpers/fixtures';

beforeEach(resetDatabase);
afterEach(() => jest.restoreAllMocks());
afterAll(closeDatabase);

describe('unexpected errors', () => {
  it('answer 500 INTERNAL_ERROR without leaking the cause', async () => {
    const admin = await createUser('admin');
    jest.spyOn(eventRepository, 'create').mockRejectedValue(new Error('connection refused at 10.0.0.5'));

    const response = await request(createApp()).post('/api/events').set('Authorization', admin.auth).send(eventBody());

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ error: { code: 'INTERNAL_ERROR', message: 'Something went wrong' } });
  });

  it('are logged outside the test environment', async () => {
    const log = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const app = express();
    app.get('/boom', () => {
      throw new Error('kaboom');
    });
    app.use(errorHandler);
    process.env.NODE_ENV = 'production';

    try {
      await request(app).get('/boom');
    } finally {
      process.env.NODE_ENV = 'test';
    }

    expect(log).toHaveBeenCalledWith(expect.objectContaining({ message: 'kaboom' }));
  });

  it('are not logged during tests, to keep output clean', async () => {
    const log = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const app = express();
    app.get('/boom', () => {
      throw new Error('kaboom');
    });
    app.use(errorHandler);

    await request(app).get('/boom');

    expect(log).not.toHaveBeenCalled();
  });

  it('pass through when a booking insert fails for another reason', async () => {
    const failingDb = { query: jest.fn().mockRejectedValue(new Error('disk full')) };

    await expect(
      bookingRepository.insert(failingDb as never, { userId: 'u', eventId: 'e', tickets: 1, unitPriceCents: 1 }),
    ).rejects.toThrow('disk full');
  });
});

describe('bookingRepository.getById', () => {
  it('fails loudly if a booking it just wrote cannot be read back', async () => {
    const emptyDb = { query: jest.fn().mockResolvedValue({ rows: [] }) };

    await expect(bookingRepository.getById('missing', emptyDb as never)).rejects.toThrow(/vanished/);
  });
});

describe('currentUser', () => {
  it('throws 401 when used on a route without requireAuth', () => {
    expect(() => currentUser({} as express.Request)).toThrow(expect.objectContaining({ status: 401, code: 'UNAUTHENTICATED' }));
  });
});

describe('a JSON body that is not an object', () => {
  it('reports the problem against the whole body', async () => {
    const response = await request(createApp()).post('/api/auth/login').send([1, 2, 3]);

    expect(response.status).toBe(400);
    expect(response.body.error.details).toEqual([expect.objectContaining({ field: 'body' })]);
  });
});
