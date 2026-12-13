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

/** Plain SQL access to the users table. */
export const userRepository = {
  async findByEmail(email: string): Promise<UserWithHash | null> {
    const { rows } = await pool.query<UserRow>('SELECT * FROM users WHERE lower(email) = lower($1)', [email]);
    return rows[0] ? toUser(rows[0]) : null;
  },

  /** Inserts a user, or returns null when the email is already taken. */
  async create(input: { name: string; email: string; passwordHash: string; role: Role }): Promise<UserWithHash | null> {
    const { rows } = await pool.query<UserRow>(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT ((lower(email))) DO NOTHING
       RETURNING *`,
      [input.name, input.email, input.passwordHash, input.role],
    );
    return rows[0] ? toUser(rows[0]) : null;
  },

  /**
   * Finds the user for a Google account, in this order: by Google id; by email
   * (linking Google to that account, which keeps its role); or creates a new
   * regular user. Returns null when the email belongs to another Google account.
   */
  async findOrCreateGoogleUser(input: { googleSub: string; email: string; name: string }): Promise<UserWithHash | null> {
    const linked = await pool.query<UserRow>('SELECT * FROM users WHERE google_sub = $1', [input.googleSub]);
    if (linked.rows[0]) return toUser(linked.rows[0]);

    const byEmail = await pool.query<UserRow>(
      `UPDATE users SET google_sub = $1
       WHERE lower(email) = lower($2) AND google_sub IS NULL
       RETURNING *`,
      [input.googleSub, input.email],
    );
    if (byEmail.rows[0]) return toUser(byEmail.rows[0]);

    const created = await pool.query<UserRow>(
      `INSERT INTO users (name, email, google_sub, role)
       VALUES ($1, $2, $3, 'user')
       ON CONFLICT DO NOTHING
       RETURNING *`,
      [input.name, input.email, input.googleSub],
    );
    return created.rows[0] ? toUser(created.rows[0]) : null;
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
