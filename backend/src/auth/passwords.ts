import bcrypt from 'bcryptjs';
import { config } from '../config';

export function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, config.bcryptRounds);
}

/** False when there is no hash, as for accounts that only sign in with Google. */
export async function verifyPassword(plain: string, hash: string | null): Promise<boolean> {
  return hash !== null && bcrypt.compare(plain, hash);
}
