import { pool } from '../db/pool';
import type { Role, User } from './types';

interface UserRow {
  id: string;
  name: string;
  email: string;
  role: Role;
  password_hash: string;
}

export interface UserWithHash extends User {
  passwordHash: string;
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
