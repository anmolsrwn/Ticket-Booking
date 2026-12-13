import type { AuthUser } from '../auth/types';

declare global {
  namespace Express {
    interface Request {
      /** Set by requireAuth once the bearer token is verified. */
      user?: AuthUser;
    }
  }
}

export {};
