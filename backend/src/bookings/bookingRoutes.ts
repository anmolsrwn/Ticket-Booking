import { Router } from 'express';
import { requireAuth } from '../http/authMiddleware';
import * as bookings from './bookingService';

/** Booking routes, mounted at /api. Every route needs a logged-in user. */
export const bookingRouter = Router();

bookingRouter.post('/events/:id/book', requireAuth, async (req, res) => {
  res.status(201).json({ booking: await bookings.bookTickets(req.user!.id, req.params.id, req.body) });
});

bookingRouter.get('/bookings/me', requireAuth, async (req, res) => {
  res.json({ bookings: await bookings.listForUser(req.user!.id) });
});

bookingRouter.post('/bookings/:id/cancel', requireAuth, async (req, res) => {
  res.json({ booking: await bookings.cancelBooking(req.user!.id, req.params.id) });
});
