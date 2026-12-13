import { Router } from 'express';
import { requireAdmin, requireAuth } from '../http/authMiddleware';
import * as events from './eventService';

export const eventRouter = Router();

eventRouter.use(requireAuth);

eventRouter.get('/', async (_req, res) => {
  res.json({ events: await events.listUpcoming() });
});

// Declared before any "/:id" route so "search" is never read as an id.
eventRouter.get('/search', async (req, res) => {
  res.json({ events: await events.search(req.query) });
});

eventRouter.get('/:id', async (req, res) => {
  res.json({ event: await events.getEvent(req.params.id) });
});

eventRouter.post('/', requireAdmin, async (req, res) => {
  res.status(201).json({ event: await events.createEvent(req.body) });
});

eventRouter.put('/:id', requireAdmin, async (req, res) => {
  res.json({ event: await events.replaceEvent(req.params.id, req.body) });
});

eventRouter.delete('/:id', requireAdmin, async (req, res) => {
  await events.deleteEvent(req.params.id);
  res.status(204).end();
});

eventRouter.post('/:id/add-seats', requireAdmin, async (req, res) => {
  res.json({ event: await events.addSeats(req.params.id, req.body) });
});
