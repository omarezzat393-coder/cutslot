import { Router } from 'express';
import { z } from 'zod';
import { ValidationError } from '../domain/errors';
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
    const { from, to } = req.query;
    if (from === undefined && to === undefined) { res.json({ bookings: await bookings.listFor(currentUser(req)) }); return; }
    const range = parse(z.object({from:z.string().datetime({offset:true}),to:z.string().datetime({offset:true})}),{from,to});
    const start = new Date(range.from), end = new Date(range.to);
    if (start >= end || end.getTime()-start.getTime()>26*3600000) throw new ValidationError('Select a single day.');
    res.json({ bookings: await bookings.listFor(currentUser(req), {from:start,to:end}) });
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
