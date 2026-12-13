/** CLI entry point: `npm run migrate` applies pending migrations to DATABASE_URL. */
import { runMigrations } from './migrate';
import { pool } from './pool';

runMigrations()
  .then((applied) => {
    console.log(applied.length ? `Applied: ${applied.join(', ')}` : 'Database is up to date.');
  })
  .catch((error: unknown) => {
    console.error('Migration failed:', error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
