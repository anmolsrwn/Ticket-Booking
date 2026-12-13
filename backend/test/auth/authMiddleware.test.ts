import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { requireAdmin, requireAuth } from '../../src/http/authMiddleware';
import { errorHandler } from '../../src/http/errors';
import { signToken } from '../../src/auth/tokens';

/** A tiny app with one protected and one admin route, to test the middleware alone. */
function buildApp() {
  const app = express();
  app.get('/protected', requireAuth, (req, res) => {
    res.json({ user: req.user });
  });
  app.get('/admin', requireAuth, requireAdmin, (_req, res) => {
    res.json({ ok: true });
  });
  app.use(errorHandler);
  return app;
}

const app = buildApp();
const userId = '7b0f0c3e-1111-4222-8333-944455556666';

describe('requireAuth', () => {
  it('rejects a request without a token', async () => {
    const response = await request(app).get('/protected');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('rejects a token that is not a Bearer token', async () => {
    const token = signToken({ id: userId, role: 'user' });

    const response = await request(app).get('/protected').set('Authorization', token);

    expect(response.status).toBe(401);
  });

  it('rejects a token signed with another secret', async () => {
    const forged = jwt.sign({ sub: userId, role: 'admin' }, 'someone-elses-secret');

    const response = await request(app).get('/protected').set('Authorization', `Bearer ${forged}`);

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('rejects a token with an unknown role', async () => {
    const odd = jwt.sign({ sub: userId, role: 'superuser' }, process.env.JWT_SECRET!);

    const response = await request(app).get('/protected').set('Authorization', `Bearer ${odd}`);

    expect(response.status).toBe(401);
  });

  it('rejects an expired token', async () => {
    const expired = jwt.sign({ sub: userId, role: 'user' }, process.env.JWT_SECRET!, { expiresIn: -10 });

    const response = await request(app).get('/protected').set('Authorization', `Bearer ${expired}`);

    expect(response.status).toBe(401);
  });

  it('lets a valid token through and exposes the user id and role', async () => {
    const token = signToken({ id: userId, role: 'user' });

    const response = await request(app).get('/protected').set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.user).toEqual({ id: userId, role: 'user' });
  });
});

describe('requireAdmin', () => {
  it('rejects a regular user with 403 FORBIDDEN', async () => {
    const token = signToken({ id: userId, role: 'user' });

    const response = await request(app).get('/admin').set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('FORBIDDEN');
  });

  it('lets an admin through', async () => {
    const token = signToken({ id: userId, role: 'admin' });

    const response = await request(app).get('/admin').set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
  });
});
