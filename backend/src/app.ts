import express from 'express';
import { authRouter } from './auth/authRoutes';
import { bookingRouter } from './bookings/bookingRoutes';
import { eventRouter } from './events/eventRoutes';
import { errorHandler, notFoundHandler } from './http/errors';

/** Builds the Express app. Kept separate from server.ts so tests can use it directly. */
export function createApp() {
  const app = express();
  app.use(express.json());

  app.use('/api/auth', authRouter);
  app.use('/api/events', eventRouter);
  app.use('/api', bookingRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
