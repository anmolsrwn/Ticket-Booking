import jwt, { type SignOptions } from 'jsonwebtoken';
import { config } from '../config';
import { isUuid } from '../http/ids';
import type { AuthUser, Role } from './types';

/** Issues a JWT whose payload is `{ sub: userId, role }`. */
export function signToken(user: AuthUser): string {
  const options: SignOptions = { expiresIn: config.jwtExpiresIn as SignOptions['expiresIn'] };
  return jwt.sign({ sub: user.id, role: user.role }, config.jwtSecret, options);
}

/** Returns the user in a valid token, or null if it is forged, expired or malformed. */
export function verifyToken(token: string): AuthUser | null {
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    if (typeof payload === 'string' || typeof payload.sub !== 'string' || !isUuid(payload.sub)) return null;
    const role = payload.role as Role;
    if (role !== 'user' && role !== 'admin') return null;
    return { id: payload.sub, role };
  } catch {
    return null;
  }
}
