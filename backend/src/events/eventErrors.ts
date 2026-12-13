import { ApiError } from '../http/errors';

/** Errors about events that both the events and bookings features raise. */
export const eventNotFound = () => new ApiError(404, 'EVENT_NOT_FOUND', 'Event not found');

export const eventAlreadyStarted = () =>
  new ApiError(409, 'EVENT_ALREADY_STARTED', 'This event has already started');
