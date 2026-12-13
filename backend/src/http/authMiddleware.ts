import type { NextFunction, Request, Response } from 'express';
import type { AuthUser } from '../auth/types';
import { verifyToken } from '../auth/tokens';
import { ApiError } from './errors';

/** Requires `Authorization: Bearer <jwt>` and sets req.user. */
export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const [scheme, token] = (req.headers.authorization ?? '').split(' ');
  const user = scheme === 'Bearer' && token ? verifyToken(token) : null;
  if (!user) {
    next(new ApiError(401, 'UNAUTHENTICATED', 'A valid login token is required'));
    return;
  }
  req.user = user;
  next();
}

/** Requires the authenticated user to be an admin. Use after requireAuth. */
export function requireAdmin(req: Request, _res: Response, next: NextFunction): void {
  if (req.user?.role !== 'admin') {
    next(new ApiError(403, 'FORBIDDEN', 'Admin access is required'));
    return;
  }
  next();
}

/** The logged-in user for a route behind requireAuth. */
export function currentUser(req: Request): AuthUser {
  if (!req.user) throw new ApiError(401, 'UNAUTHENTICATED', 'A valid login token is required');
  return req.user;
}
