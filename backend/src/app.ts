import express from 'express';
import { errorHandler, notFoundHandler } from './http/errors';

/** Builds the Express app. Kept separate from server.ts so tests can use it directly. */
export function createApp() {
  const app = express();
  app.use(express.json());

  // Feature routers are mounted here as they are built.

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
