import { pool } from '../db/pool';
import type { Role, User } from './types';

interface UserRow {
  id: string;
  name: string;
  email: string;
  role: Role;
  password_hash: string | null;
  google_sub: string | null;
}

export interface UserWithHash extends User {
  /** Null for accounts that only sign in with Google. */
  passwordHash: string | null;
}

function toUser(row: UserRow): UserWithHash {
  return { id: row.id, name: row.name, email: row.email, role: row.role, passwordHash: row.password_hash };
}

/** Runs a query that returns at most one user row. */
async function queryUser(sql: string, values: unknown[]): Promise<UserWithHash | null> {
  const { rows } = await pool.query<UserRow>(sql, values);
  return rows[0] ? toUser(rows[0]) : null;
}

/** Plain SQL access to the users table. */
export const userRepository = {
  async findByEmail(email: string): Promise<UserWithHash | null> {
    return queryUser('SELECT * FROM users WHERE lower(email) = lower($1)', [email]);
  },

  /** Inserts a user, or returns null when the email is already taken. */
  async create(input: { name: string; email: string; passwordHash: string; role: Role }): Promise<UserWithHash | null> {
    return queryUser(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT ((lower(email))) DO NOTHING
       RETURNING *`,
      [input.name, input.email, input.passwordHash, input.role],
    );
  },

  /**
   * Finds the user for a Google account, in this order: by Google id; by email
   * (linking Google to that account, which keeps its role); or creates a new
   * regular user. Returns null when the email belongs to another Google account.
   */
  async findOrCreateGoogleUser(input: { googleSub: string; email: string; name: string }): Promise<UserWithHash | null> {
    return (
      (await queryUser('SELECT * FROM users WHERE google_sub = $1', [input.googleSub])) ??
      (await queryUser(
        `UPDATE users SET google_sub = $1
         WHERE lower(email) = lower($2) AND google_sub IS NULL
         RETURNING *`,
        [input.googleSub, input.email],
      )) ??
      // Either unique index (email or Google id) clashing means another account owns it.
      queryUser(
        `INSERT INTO users (name, email, google_sub, role)
         VALUES ($1, $2, $3, 'user')
         ON CONFLICT DO NOTHING
         RETURNING *`,
        [input.name, input.email, input.googleSub],
      )
    );
  },

  /** Creates the user as admin, or makes an existing user with that email an admin. */
  async upsertAdmin(input: { name: string; email: string; passwordHash: string }): Promise<void> {
    await pool.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, 'admin')
       ON CONFLICT ((lower(email))) DO UPDATE
         SET role = 'admin', password_hash = EXCLUDED.password_hash, name = EXCLUDED.name`,
      [input.name, input.email, input.passwordHash],
    );
  },
};
