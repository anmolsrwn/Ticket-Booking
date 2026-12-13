import type { z } from 'zod';
import { ApiError } from './errors';

/**
 * Parses `input` with a Zod schema. On failure throws a 400 VALIDATION_ERROR
 * whose `details` list each bad field, as the contract describes.
 */
export function validate<T extends z.ZodType>(schema: T, input: unknown, message = 'Invalid request'): z.infer<T> {
  const result = schema.safeParse(input);
  if (result.success) return result.data;

  const details = result.error.issues.map((issue) => ({
    field: issue.path.join('.') || 'body',
    message: issue.message,
  }));
  throw new ApiError(400, 'VALIDATION_ERROR', message, details);
}
