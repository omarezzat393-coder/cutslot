import { ConflictError, ForbiddenError, NotFoundError, SlotAlreadyBookedError } from '../../src/domain/errors';
import { createTestWorld } from '../support/testWorld';

describe('BookingService', () => {
  describe('FR2 - a customer books a free slot', () => {
    it('creates a PENDING booking with the price copied from the service', async () => {
      const world = createTestWorld();

      const booking = await world.bookingService.create(world.authUser(world.users.omar), {
        serviceId: world.services.haircut.id,
        slotId: world.slots.futureSlot.id,
      });

      expect(booking.status).toBe('PENDING');
      expect(booking.price).toBe(25);
      expect(booking.userId).toBe(world.users.omar.id);
    });

    it('creates a CONFIRMED booking when AUTO_CONFIRM is ON', async () => {
      const world = createTestWorld();
      world.flags.set('AUTO_CONFIRM', true);

      const booking = await world.bookingService.create(world.authUser(world.users.omar), {
        serviceId: world.services.haircut.id,
        slotId: world.slots.futureSlot.id,
      });

      expect(booking.status).toBe('CONFIRMED');
    });

    it('BR1 - rejects a second booking for the same slot', async () => {
      const world = createTestWorld();
      const request = { serviceId: world.services.haircut.id, slotId: world.slots.futureSlot.id };
      await world.bookingService.create(world.authUser(world.users.omar), request);

      await expect(world.bookingService.create(world.authUser(world.users.sara), request)).rejects.toThrow(
        SlotAlreadyBookedError,
      );
    });

    it('BR2 - rejects a booking for an inactive service', async () => {
      const world = createTestWorld();

      await expect(
        world.bookingService.create(world.authUser(world.users.omar), {
          serviceId: world.services.paused.id,
          slotId: world.slots.pausedServiceSlot.id,
        }),
      ).rejects.toThrow(ConflictError);
    });

    it('BR6 - rejects a booking for a slot in the past', async () => {
      const world = createTestWorld();

      await expect(
        world.bookingService.create(world.authUser(world.users.omar), {
          serviceId: world.services.haircut.id,
          slotId: world.slots.pastSlot.id,
        }),
      ).rejects.toThrow(ConflictError);
    });

    it('rejects an unknown slot', async () => {
      const world = createTestWorld();

      await expect(
        world.bookingService.create(world.authUser(world.users.omar), {
          serviceId: world.services.haircut.id,
          slotId: 999,
        }),
      ).rejects.toThrow(NotFoundError);
    });

    it('publishes a status-changed event for the customer and the assigned barber', async () => {
      const world = createTestWorld();

      const booking = await world.bookingService.create(world.authUser(world.users.omar), {
        serviceId: world.services.haircut.id,
        slotId: world.slots.futureSlot.id,
      });

      expect(world.events.events).toHaveLength(1);
      expect(world.events.events[0]).toMatchObject({
        type: 'booking.status_changed',
        bookingId: booking.id,
        previousStatus: null,
        newStatus: 'PENDING',
        customerId: world.users.omar.id,
        staffId: world.users.karim.id,
      });
    });
  });

  describe('FR4 - a customer cancels their own booking', () => {
    async function worldWithOmarsBooking() {
      const world = createTestWorld();
      const booking = await world.bookingService.create(world.authUser(world.users.omar), {
        serviceId: world.services.haircut.id,
        slotId: world.slots.futureSlot.id,
      });
      return { world, booking };
    }

    it('cancels the booking and frees the slot for another customer', async () => {
      const { world, booking } = await worldWithOmarsBooking();

      const cancelled = await world.bookingService.cancel(world.authUser(world.users.omar), booking.id);
      const rebooked = await world.bookingService.create(world.authUser(world.users.sara), {
        serviceId: world.services.haircut.id,
        slotId: world.slots.futureSlot.id,
      });

      expect(cancelled.status).toBe('CANCELLED');
      expect(rebooked.userId).toBe(world.users.sara.id);
    });

    it("BR4 - does not let a customer cancel someone else's booking", async () => {
      const { world, booking } = await worldWithOmarsBooking();

      await expect(world.bookingService.cancel(world.authUser(world.users.sara), booking.id)).rejects.toThrow(
        ForbiddenError,
      );
    });

    it('rejects cancelling after the appointment has started', async () => {
      const { world, booking } = await worldWithOmarsBooking();
      world.clock.now = new Date(booking.startsAt.getTime() + 60_000);

      await expect(world.bookingService.cancel(world.authUser(world.users.omar), booking.id)).rejects.toThrow(
        ConflictError,
      );
    });

    it('BR3 - rejects cancelling a booking that is already cancelled', async () => {
      const { world, booking } = await worldWithOmarsBooking();
      await world.bookingService.cancel(world.authUser(world.users.omar), booking.id);

      await expect(world.bookingService.cancel(world.authUser(world.users.omar), booking.id)).rejects.toThrow(
        ConflictError,
      );
    });
  });

  describe('FR3 - a barber confirms and completes assigned bookings', () => {
    async function worldWithPendingBooking() {
      const world = createTestWorld();
      const booking = await world.bookingService.create(world.authUser(world.users.omar), {
        serviceId: world.services.haircut.id,
        slotId: world.slots.futureSlot.id,
      });
      return { world, booking };
    }

    it('lets the assigned barber confirm and then complete the booking', async () => {
      const { world, booking } = await worldWithPendingBooking();
      const karim = world.authUser(world.users.karim);

      const confirmed = await world.bookingService.confirm(karim, booking.id);
      world.clock.now = new Date(booking.startsAt.getTime() + 3600000);
      const completed = await world.bookingService.complete(karim, booking.id);

      expect(confirmed.status).toBe('CONFIRMED');
      expect(completed.status).toBe('COMPLETED');
      expect(world.events.events.map((event) => event.newStatus)).toEqual(['PENDING', 'CONFIRMED', 'COMPLETED']);
    });

    it('BR5 - does not let a different barber confirm the booking', async () => {
      const { world, booking } = await worldWithPendingBooking();

      await expect(world.bookingService.confirm(world.authUser(world.users.youssef), booking.id)).rejects.toThrow(
        ForbiddenError,
      );
    });

    it('BR5 - lets an admin confirm any booking', async () => {
      const { world, booking } = await worldWithPendingBooking();

      const confirmed = await world.bookingService.confirm(world.authUser(world.users.admin), booking.id);

      expect(confirmed.status).toBe('CONFIRMED');
    });

    it('BR3 - does not let a PENDING booking jump straight to COMPLETED', async () => {
      const { world, booking } = await worldWithPendingBooking();

      await expect(world.bookingService.complete(world.authUser(world.users.karim), booking.id)).rejects.toThrow(
        ConflictError,
      );
    });
  });
});
