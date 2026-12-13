import request from 'supertest';
import { createApp } from '../../src/app';
import { pool } from '../../src/db/pool';
import { closeDatabase, resetDatabase } from '../helpers/db';

const app = createApp();

const asha = { name: 'Asha Rao', email: 'Asha@Example.com', password: 'correct-horse' };

function register(body: object) {
  return request(app).post('/api/auth/register').send(body);
}

function login(body: object) {
  return request(app).post('/api/auth/login').send(body);
}

beforeEach(resetDatabase);
afterAll(closeDatabase);

describe('POST /api/auth/register', () => {
  it('creates a regular user and returns it with a token', async () => {
    const response = await register(asha);

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      user: { id: expect.any(String), name: 'Asha Rao', email: 'asha@example.com', role: 'user' },
      token: expect.any(String),
    });
  });

  it('ignores a role sent in the body, so nobody can sign up as admin', async () => {
    const response = await register({ ...asha, role: 'admin' });

    expect(response.status).toBe(201);
    expect(response.body.user.role).toBe('user');
  });

  it('stores a bcrypt hash, never the plain password', async () => {
    await register(asha);

    const { rows } = await pool.query('SELECT password_hash FROM users');
    expect(rows[0].password_hash).not.toBe(asha.password);
    expect(rows[0].password_hash).toMatch(/^\$2[aby]\$/);
  });

  it('rejects an email that is already registered, ignoring case', async () => {
    await register(asha);

    const response = await register({ ...asha, email: 'ASHA@example.com' });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('EMAIL_TAKEN');
  });

  it.each([
    ['a missing name', { email: 'a@b.com', password: 'long-enough' }, 'name'],
    ['an invalid email', { name: 'A', email: 'not-an-email', password: 'long-enough' }, 'email'],
    ['a password shorter than 8 characters', { name: 'A', email: 'a@b.com', password: 'short' }, 'password'],
  ])('rejects %s with field details', async (_label, body, field) => {
    const response = await register(body);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details).toEqual(
      expect.arrayContaining([expect.objectContaining({ field })]),
    );
  });
});

describe('POST /api/auth/login', () => {
  beforeEach(async () => {
    await register(asha);
  });

  it('returns the user and a token for correct credentials, ignoring email case', async () => {
    const response = await login({ email: 'ASHA@EXAMPLE.COM', password: asha.password });

    expect(response.status).toBe(200);
    expect(response.body.user).toMatchObject({ email: 'asha@example.com', role: 'user' });
    expect(response.body.token).toEqual(expect.any(String));
  });

  it.each([
    ['a wrong password', { email: asha.email, password: 'wrong-password' }],
    ['an unknown email', { email: 'nobody@example.com', password: asha.password }],
  ])('rejects %s with the same INVALID_CREDENTIALS error', async (_label, body) => {
    const response = await login(body);

    expect(response.status).toBe(401);
    expect(response.body.error).toEqual({
      code: 'INVALID_CREDENTIALS',
      message: 'Invalid email or password',
    });
  });

  it('rejects a request without a password', async () => {
    const response = await login({ email: asha.email });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });
});
