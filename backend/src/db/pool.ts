import { Pool } from 'pg';
import { config } from '../config';

/** Shared connection pool for the whole app. */
export const pool = new Pool({ connectionString: config.databaseUrl });
