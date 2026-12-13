import request from 'supertest';
import { createApp } from '../src/app';

describe('app error handling (contract error format)', () => {
  const app = createApp();

  it('answers unknown routes with 404 ROUTE_NOT_FOUND', async () => {
    const response = await request(app).get('/api/does-not-exist');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: { code: 'ROUTE_NOT_FOUND', message: expect.any(String) },
    });
  });

  it('answers malformed JSON bodies with 400 VALIDATION_ERROR', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": ');

    expect(response.status).toBe(400);
    expect(response.body.error).toMatchObject({ code: 'VALIDATION_ERROR' });
  });
});
