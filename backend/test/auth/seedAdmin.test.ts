import request from 'supertest';
import { createApp } from '../../src/app';
import { pool } from '../../src/db/pool';
import { seedAdmin } from '../../src/auth/seedAdmin';
import { closeDatabase, resetDatabase } from '../helpers/db';

const admin = { name: 'Admin', email: 'admin@example.com', password: 'admin-password' };

beforeEach(resetDatabase);
afterAll(closeDatabase);

describe('seedAdmin', () => {
  it('creates an admin who can log in', async () => {
    await seedAdmin(admin);

    const response = await request(createApp())
      .post('/api/auth/login')
      .send({ email: admin.email, password: admin.password });

    expect(response.status).toBe(200);
    expect(response.body.user.role).toBe('admin');
  });

  it('is safe to run twice and never creates a duplicate', async () => {
    await seedAdmin(admin);
    await seedAdmin(admin);

    const { rows } = await pool.query('SELECT count(*)::int AS count FROM users');
    expect(rows[0].count).toBe(1);
  });

  it('promotes an existing account with the same email to admin', async () => {
    await request(createApp()).post('/api/auth/register').send(admin);

    await seedAdmin(admin);

    const { rows } = await pool.query('SELECT role FROM users WHERE email = $1', [admin.email]);
    expect(rows[0].role).toBe('admin');
  });
});
