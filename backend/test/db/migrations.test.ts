import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pool } from '../../src/db/pool';
import { runMigrations } from '../../src/db/migrate';

/** Wipes the test database so migrations run from a clean slate. */
async function dropEverything(): Promise<void> {
  await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
}

async function tableNames(): Promise<string[]> {
  const { rows } = await pool.query<{ table_name: string }>(
    `SELECT table_name FROM information_schema.tables
     WHERE table_schema = 'public' ORDER BY table_name`,
  );
  return rows.map((row) => row.table_name);
}

async function insertEvent(code: string, seats = 10): Promise<void> {
  await pool.query(
    `INSERT INTO events (code, name, venue, category, starts_at, ticket_price_cents, seats_available)
     VALUES ($1, 'Rock Night', 'City Arena', 'concert', now() + interval '1 day', 4999, $2)`,
    [code, seats],
  );
}

describe('database migrations', () => {
  beforeAll(async () => {
    await dropEverything();
    await runMigrations();
  });

  afterAll(async () => {
    await pool.end();
  });

  it('creates the users, events and bookings tables', async () => {
    expect(await tableNames()).toEqual(
      expect.arrayContaining(['bookings', 'events', 'users']),
    );
  });

  it('is safe to run again (already applied migrations are skipped)', async () => {
    await expect(runMigrations()).resolves.not.toThrow();
  });

  it('treats event codes as unique regardless of case', async () => {
    await insertEvent('ROCK-1');
    await expect(insertEvent('rock-1')).rejects.toThrow(/events_code_key/);
  });

  it('never lets seats available go below zero', async () => {
    await expect(insertEvent('NEG-1', -1)).rejects.toThrow(/seats_available/);
  });

  it('lets a Google account have no password, but each Google id belongs to one user', async () => {
    await pool.query("INSERT INTO users (name, email, google_sub) VALUES ('Ravi', 'ravi@gmail.com', 'g-1')");

    await expect(
      pool.query("INSERT INTO users (name, email, google_sub) VALUES ('Other', 'other@gmail.com', 'g-1')"),
    ).rejects.toThrow(/users_google_sub_key/);
  });

  it('never stores a user who has neither a password nor a Google id', async () => {
    await expect(
      pool.query("INSERT INTO users (name, email) VALUES ('Nobody', 'nobody@example.com')"),
    ).rejects.toThrow(/users_login_method_check/);
  });

  it('rolls back a failing migration and does not record it', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'migrations-'));
    await writeFile(path.join(dir, '900_good.sql'), 'CREATE TABLE migration_probe (id INT);');
    await writeFile(path.join(dir, '901_bad.sql'), 'CREATE TABLE half_done (id INT); THIS IS NOT SQL;');

    await expect(runMigrations(dir)).rejects.toThrow();

    expect(await tableNames()).toContain('migration_probe');
    expect(await tableNames()).not.toContain('half_done');
    const { rows } = await pool.query("SELECT name FROM schema_migrations WHERE name LIKE '90%' ORDER BY name");
    expect(rows.map((row) => row.name)).toEqual(['900_good.sql']);
  });
});
