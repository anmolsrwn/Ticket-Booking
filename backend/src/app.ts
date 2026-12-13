import path from 'node:path';
import express from 'express';
import { authRouter } from './auth/authRoutes';
import { bookingRouter } from './bookings/bookingRoutes';
import { eventRouter } from './events/eventRoutes';
import { errorHandler, notFoundHandler } from './http/errors';

export interface AppOptions {
  /** Folder with the built website (frontend/dist). When set, the API server also serves the site. */
  staticDir?: string;
}

/** Builds the Express app. Kept separate from server.ts so tests can use it directly. */
export function createApp({ staticDir }: AppOptions = {}) {
  const app = express();
  app.use(express.json());

  app.use('/api/auth', authRouter);
  app.use('/api/events', eventRouter);
  app.use('/api', bookingRouter);

  if (staticDir) {
    app.use(express.static(staticDir));
    // The site routes in the browser (e.g. /events/123): any other page gets index.html.
    app.get(/^\/(?!api(\/|$)).*/, (_req, res) => {
      res.sendFile(path.resolve(staticDir, 'index.html'));
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
