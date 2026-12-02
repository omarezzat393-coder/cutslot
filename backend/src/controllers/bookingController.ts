import { Router } from 'express';
import { currentUser, requireRole } from '../middleware/auth';
import { createBookingSchema, parse, parseId } from '../middleware/validation';
import { BookingService } from '../services/bookingService';

export function bookingController(bookings: BookingService): Router {
  const router = Router();

  router.post('/', requireRole('CUSTOMER'), async (req, res) => {
    const input = parse(createBookingSchema, req.body);
    res.status(201).json(await bookings.create(currentUser(req), input));
  });

  router.get('/', async (req, res) => {
    res.json({ bookings: await bookings.listFor(currentUser(req)) });
  });

  router.get('/:id', async (req, res) => {
    res.json(await bookings.getById(currentUser(req), parseId(req.params.id)));
  });

  router.patch('/:id/cancel', requireRole('CUSTOMER'), async (req, res) => {
    const booking = await bookings.cancel(currentUser(req), parseId(req.params.id));
    res.json({ ...booking, slotReleased: true });
  });

  router.patch('/:id/confirm', requireRole('STAFF', 'ADMIN'), async (req, res) => {
    res.json(await bookings.confirm(currentUser(req), parseId(req.params.id)));
  });

  router.patch('/:id/complete', requireRole('STAFF', 'ADMIN'), async (req, res) => {
    res.json(await bookings.complete(currentUser(req), parseId(req.params.id)));
  });

  return router;
}
