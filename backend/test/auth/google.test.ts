import request from 'supertest';
import { createApp } from '../../src/app';
import { config } from '../../src/config';
import { pool } from '../../src/db/pool';
import { verifyGoogleIdToken, type GoogleProfile } from '../../src/auth/google';
import { verifyToken } from '../../src/auth/tokens';
import { seedAdmin } from '../../src/auth/seedAdmin';
import { closeDatabase, resetDatabase } from '../helpers/db';

// The real check talks to Google; here each test decides what the token proves.
jest.mock('../../src/auth/google');
const verifyGoogle = jest.mocked(verifyGoogleIdToken);

const app = createApp();

const ravi: GoogleProfile = {
  sub: 'google-sub-123',
  email: 'ravi@gmail.com',
  emailVerified: true,
  name: 'Ravi Kumar',
};

function googleSignIn(body: object = { credential: 'a-google-id-token' }) {
  return request(app).post('/api/auth/google').send(body);
}

beforeEach(async () => {
  await resetDatabase();
  verifyGoogle.mockReset();
  verifyGoogle.mockResolvedValue(ravi);
});
afterAll(closeDatabase);

describe('POST /api/auth/google', () => {
  it('checks the ID token against our Google client ID', async () => {
    await googleSignIn({ credential: 'the-id-token' });

    expect(verifyGoogle).toHaveBeenCalledWith('the-id-token', 'test-client-id.apps.googleusercontent.com');
  });

  it('creates a regular user on first sign-in and returns it with our own token', async () => {
    const response = await googleSignIn();

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      user: { id: expect.any(String), name: 'Ravi Kumar', email: 'ravi@gmail.com', role: 'user' },
      token: expect.any(String),
    });
    expect(verifyToken(response.body.token)).toEqual({ id: response.body.user.id, role: 'user' });
  });

  it('stores the Google account id and no password', async () => {
    await googleSignIn();

    const { rows } = await pool.query('SELECT google_sub, password_hash FROM users');
    expect(rows).toEqual([{ google_sub: 'google-sub-123', password_hash: null }]);
  });

  it('signs the same person in again without creating a second account', async () => {
    const first = await googleSignIn();
    verifyGoogle.mockResolvedValue({ ...ravi, email: 'ravi.new@gmail.com', name: 'Ravi K' });

    const second = await googleSignIn();

    expect(second.status).toBe(200);
    expect(second.body.user.id).toBe(first.body.user.id);
    const { rows } = await pool.query('SELECT count(*)::int AS count FROM users');
    expect(rows[0].count).toBe(1);
  });

  it('links Google to an existing password account with the same email, ignoring case', async () => {
    const registered = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Ravi', email: 'Ravi@Gmail.com', password: 'correct-horse' });

    const response = await googleSignIn();

    expect(response.status).toBe(200);
    expect(response.body.user.id).toBe(registered.body.user.id);
    const login = await request(app).post('/api/auth/login').send({ email: 'ravi@gmail.com', password: 'correct-horse' });
    expect(login.status).toBe(200);
  });

  it('keeps the role of a linked account, so the seeded admin stays admin', async () => {
    await seedAdmin({ name: 'Admin', email: 'ravi@gmail.com', password: 'admin-password' });

    const response = await googleSignIn();

    expect(response.body.user.role).toBe('admin');
  });

  it('never makes a new Google user an admin', async () => {
    verifyGoogle.mockResolvedValue({ ...ravi, role: 'admin' } as GoogleProfile);

    const response = await googleSignIn({ credential: 'token', role: 'admin' });

    expect(response.body.user.role).toBe('user');
  });

  it('uses the part of the email before @ when Google gives no name', async () => {
    verifyGoogle.mockResolvedValue({ ...ravi, name: undefined });

    const response = await googleSignIn();

    expect(response.body.user.name).toBe('ravi');
  });

  it('refuses when the email is already linked to a different Google account', async () => {
    await googleSignIn();
    verifyGoogle.mockResolvedValue({ ...ravi, sub: 'another-google-sub' });

    const response = await googleSignIn();

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('EMAIL_TAKEN');
  });

  it('rejects a token Google does not vouch for', async () => {
    verifyGoogle.mockResolvedValue(null);

    const response = await googleSignIn();

    expect(response.status).toBe(401);
    expect(response.body.error).toEqual({ code: 'INVALID_GOOGLE_TOKEN', message: 'Google sign-in failed. Please try again.' });
  });

  it('rejects a Google account whose email is not verified', async () => {
    verifyGoogle.mockResolvedValue({ ...ravi, emailVerified: false });

    const response = await googleSignIn();

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('INVALID_GOOGLE_TOKEN');
    const { rows } = await pool.query('SELECT count(*)::int AS count FROM users');
    expect(rows[0].count).toBe(0);
  });

  it('rejects a request without a credential', async () => {
    const response = await googleSignIn({});

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details).toEqual([expect.objectContaining({ field: 'credential' })]);
    expect(verifyGoogle).not.toHaveBeenCalled();
  });

  it('answers 503 when the server has no Google client ID configured', async () => {
    const saved = config.googleClientId;
    config.googleClientId = undefined;
    try {
      const response = await googleSignIn();

      expect(response.status).toBe(503);
      expect(response.body.error.code).toBe('GOOGLE_SIGN_IN_DISABLED');
      expect(verifyGoogle).not.toHaveBeenCalled();
    } finally {
      config.googleClientId = saved;
    }
  });
});

describe('password login for a Google-only account', () => {
  it('fails with INVALID_CREDENTIALS, since there is no password to match', async () => {
    await googleSignIn();

    const response = await request(app).post('/api/auth/login').send({ email: 'ravi@gmail.com', password: 'anything-at-all' });

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('INVALID_CREDENTIALS');
  });
});
