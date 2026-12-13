import { pool } from '../../src/db/pool';
import { runMigrations } from '../../src/db/migrate';

/** Makes sure the schema exists and every table is empty. Call in beforeEach. */
export async function resetDatabase(): Promise<void> {
  await runMigrations();
  await pool.query('TRUNCATE bookings, events, users RESTART IDENTITY CASCADE');
}

/** Closes the shared pool so Jest can exit. Call in afterAll. */
export async function closeDatabase(): Promise<void> {
  await pool.end();
}
