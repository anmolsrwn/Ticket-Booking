import type { NextFunction, Request, Response } from 'express';

/** Error codes from docs/api-contract.md. */
export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHENTICATED'
  | 'INVALID_CREDENTIALS'
  | 'INVALID_GOOGLE_TOKEN'
  | 'GOOGLE_SIGN_IN_DISABLED'
  | 'FORBIDDEN'
  | 'NOT_BOOKING_OWNER'
  | 'EVENT_NOT_FOUND'
  | 'BOOKING_NOT_FOUND'
  | 'ROUTE_NOT_FOUND'
  | 'EMAIL_TAKEN'
  | 'EVENT_CODE_TAKEN'
  | 'EVENT_ALREADY_STARTED'
  | 'INSUFFICIENT_SEATS'
  | 'BOOKING_ALREADY_CANCELLED'
  | 'EVENT_HAS_BOOKINGS'
  | 'INTERNAL_ERROR';

export interface FieldIssue {
  field: string;
  message: string;
}

/** An error that maps directly to a contract error response. Throw it from anywhere. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode,
    message: string,
    readonly details?: FieldIssue[],
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** Express's JSON parser throws a SyntaxError carrying the raw body. */
function isMalformedJson(error: unknown): boolean {
  return error instanceof SyntaxError && 'body' in error;
}

function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (isMalformedJson(error)) return new ApiError(400, 'VALIDATION_ERROR', 'Malformed JSON body');
  return new ApiError(500, 'INTERNAL_ERROR', 'Something went wrong');
}

/** Fallback for requests that matched no route. */
export function notFoundHandler(_req: Request, _res: Response, next: NextFunction): void {
  next(new ApiError(404, 'ROUTE_NOT_FOUND', 'Route not found'));
}

/** Turns any thrown error into the contract's `{ error: { code, message, details? } }` shape. */
export function errorHandler(error: unknown, _req: Request, res: Response, _next: NextFunction): void {
  const apiError = toApiError(error);
  if (apiError.status === 500 && process.env.NODE_ENV !== 'test') {
    console.error(error);
  }

  const { code, message, details } = apiError;
  res.status(apiError.status).json({ error: details ? { code, message, details } : { code, message } });
}
