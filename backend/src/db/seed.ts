/**
 * CLI entry point: `npm run seed` creates the admin account from
 * ADMIN_EMAIL, ADMIN_PASSWORD and ADMIN_NAME (defaults to "Admin").
 */
import { seedAdmin } from '../auth/seedAdmin';
import { pool } from './pool';

async function main(): Promise<void> {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password || password.length < 8) {
    throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD (at least 8 characters) in backend/.env');
  }
  await seedAdmin({ name: process.env.ADMIN_NAME ?? 'Admin', email, password });
  console.log(`Admin account ready: ${email}`);
}

main()
  .catch((error: unknown) => {
    console.error('Seeding failed:', error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
