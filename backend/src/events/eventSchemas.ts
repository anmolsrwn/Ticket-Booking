import { z } from 'zod';
import { CATEGORIES } from './types';

const DAY_MS = 24 * 60 * 60 * 1000;
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/** Largest value a Postgres INTEGER column can hold. */
export const MAX_DB_INTEGER = 2_147_483_647;

const wholeNumber = (field: string) =>
  z
    .number({ error: `${field} must be a number` })
    .int(`${field} must be a whole number`)
    .max(MAX_DB_INTEGER, `${field} must be at most ${MAX_DB_INTEGER}`);

const requiredText = (field: string) => z.string().trim().min(1, `${field} is required`);

/** Body for POST /api/events and PUT /api/events/:id (full replace). */
export const eventInputSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9-]{1,20}$/, 'Code must be 1 to 20 letters, digits or dashes')
    .transform((code) => code.toUpperCase()),
  name: requiredText('Name'),
  venue: requiredText('Venue'),
  category: z.enum(CATEGORIES, { error: `Category must be one of: ${CATEGORIES.join(', ')}` }),
  startsAt: z.iso
    .datetime({ offset: true, error: 'Start time must be an ISO 8601 date and time' })
    .transform((value) => new Date(value).toISOString())
    .refine((value) => new Date(value).getTime() > Date.now(), 'Start time must be in the future'),
  ticketPriceCents: wholeNumber('Ticket price').min(0, 'Ticket price cannot be negative'),
  seatsAvailable: wholeNumber('Seats available').min(0, 'Seats available cannot be negative'),
});

/** Body for POST /api/events/:id/add-seats. */
export const addSeatsSchema = z.object({
  seats: wholeNumber('Seats').min(1, 'Seats must be at least 1').max(100000, 'Seats must be at most 100000'),
});

/** A date ("2030-03-01") or full ISO datetime in a query string. */
const dateParam = z
  .string()
  .refine(
    (value) => (DATE_ONLY.test(value) || z.iso.datetime({ offset: true }).safeParse(value).success)
      && !Number.isNaN(Date.parse(value)),
    'Must be an ISO date or datetime',
  );

const centsParam = z
  .string()
  .regex(/^\d+$/, 'Must be a whole number of cents, 0 or more')
  .transform(Number);

const optionalText = z.string().trim().min(1).optional();

/** Query string for GET /api/events/search. */
export const searchQuerySchema = z
  .object({
    q: optionalText,
    name: optionalText,
    venue: optionalText,
    category: z.enum(CATEGORIES, { error: `Category must be one of: ${CATEGORIES.join(', ')}` }).optional(),
    from: dateParam.optional(),
    to: dateParam.optional(),
    minPrice: centsParam.optional(),
    maxPrice: centsParam.optional(),
  })
  .refine((q) => !q.from || !q.to || Date.parse(q.from) <= Date.parse(q.to), {
    message: '"from" must not be after "to"',
    path: ['from'],
  })
  .refine((q) => q.minPrice === undefined || q.maxPrice === undefined || q.minPrice <= q.maxPrice, {
    message: 'minPrice must not be above maxPrice',
    path: ['minPrice'],
  })
  .transform(({ q, name, venue, category, from, to, minPrice, maxPrice }) => ({
    text: q,
    name,
    venue,
    category,
    startsFrom: from ? new Date(from) : undefined,
    // A date-only "to" covers that whole day, so search up to (not including) the next midnight.
    startsBefore: to && DATE_ONLY.test(to) ? new Date(Date.parse(to) + DAY_MS) : undefined,
    startsUntil: to && !DATE_ONLY.test(to) ? new Date(to) : undefined,
    minPriceCents: minPrice,
    maxPriceCents: maxPrice,
  }));
