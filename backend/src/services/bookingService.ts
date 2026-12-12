import { FeatureFlags } from '../config/featureFlags';
import { canTransition } from '../domain/bookingStatus';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../domain/errors';
import { AuthUser, Booking, BookingStatus } from '../domain/types';
import { BookingEventPublisher, bookingStatusChanged } from '../notifications/events';
import { BookingRepository, ServiceRepository, SlotRepository } from '../repositories/interfaces';
import { canCancel, canConfirmOrComplete, canView } from './bookingPolicy';

export interface CreateBookingInput {
  serviceId: number;
  slotId: number;
}

/**
 * The booking workflow and its business rules (FR2, FR3, FR4).
 * It knows nothing about HTTP or SQL: it talks to repositories and a publisher through interfaces.
 */
export class BookingService {
  constructor(
    private readonly bookings: BookingRepository,
    private readonly services: ServiceRepository,
    private readonly slots: SlotRepository,
    private readonly flags: FeatureFlags,
    private readonly events: BookingEventPublisher,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async create(customer: AuthUser, input: CreateBookingInput): Promise<Booking> {
    if (customer.role !== 'CUSTOMER') throw new ForbiddenError();
    const service = await this.services.findById(input.serviceId);
    if (!service) throw new NotFoundError('Service not found.');

    const slot = await this.slots.findById(input.slotId);
    if (!slot) throw new NotFoundError('Slot not found.');

    if (slot.serviceId !== service.id) {
      throw new ValidationError('This slot does not belong to the selected service.');
    }
    // BR2 - inactive services cannot be booked.
    if (!service.active) {
      throw new ConflictError('This service is not available for booking.');
    }
    // BR6 - no bookings in the past.
    if (slot.startsAt <= this.now()) {
      throw new ConflictError('This slot has already started.');
    }

    // Feature flag: it changes the starting status only, never who is allowed to book.
    const status: BookingStatus = this.flags.isEnabled('AUTO_CONFIRM') ? 'CONFIRMED' : 'PENDING';

    // BR1 is enforced inside the repository (transaction + unique index).
    const booking = await this.bookings.create({
      userId: customer.id,
      serviceId: service.id,
      slotId: slot.id,
      startsAt: slot.startsAt,
      status,
      price: service.basePrice, // BR6 - price is copied, later price changes do not affect it
    });

    this.events.publish(bookingStatusChanged(booking, null, this.now()));
    return booking;
  }

  async getById(user: AuthUser, bookingId: number): Promise<Booking> {
    const booking = await this.findOrThrow(bookingId);
    if (!canView(user, booking)) {
      throw new ForbiddenError('You can only access your own bookings.');
    }
    return booking;
  }

  /** Each role gets its own view of the bookings. */
  async listFor(user: AuthUser, range?: { from: Date; to: Date }): Promise<Booking[]> {
    const listByRole = {
      CUSTOMER: () => this.bookings.findByCustomer(user.id),
      STAFF: () => this.bookings.findByStaff(user.id),
      ADMIN: () => this.bookings.findAll(),
    };
    const bookings = await listByRole[user.role]();
    return range ? bookings.filter(b => b.startsAt >= range.from && b.startsAt < range.to) : bookings;
  }

  async cancel(user: AuthUser, bookingId: number): Promise<Booking> {
    const booking = await this.findOrThrow(bookingId);
    if (!canCancel(user, booking)) {
      throw new ForbiddenError('You can only cancel your own bookings.');
    }
    if (booking.startsAt <= this.now()) {
      throw new ConflictError('The appointment has already started and can no longer be cancelled.');
    }
    return this.changeStatus(booking, 'CANCELLED');
  }

  async confirm(user: AuthUser, bookingId: number): Promise<Booking> {
    return this.progress(user, bookingId, 'CONFIRMED');
  }

  async complete(user: AuthUser, bookingId: number): Promise<Booking> {
    return this.progress(user, bookingId, 'COMPLETED');
  }

  private async progress(user: AuthUser, bookingId: number, to: BookingStatus): Promise<Booking> {
    const booking = await this.findOrThrow(bookingId);
    if (!canConfirmOrComplete(user, booking)) {
      throw new ForbiddenError('Only the assigned barber or an admin can update this booking.');
    }
    if (to === 'COMPLETED' && booking.startsAt > this.now()) throw new ConflictError('The appointment has not started yet.');
    return this.changeStatus(booking, to);
  }

  private async findOrThrow(bookingId: number): Promise<Booking> {
    const booking = await this.bookings.findById(bookingId);
    if (!booking) throw new NotFoundError('Booking not found.');
    return booking;
  }

  /** BR3 - applies a status change only if the transition table allows it. */
  private async changeStatus(booking: Booking, to: BookingStatus): Promise<Booking> {
    if (!canTransition(booking.status, to)) {
      throw new ConflictError(`A ${booking.status} booking cannot become ${to}.`);
    }
    const updated = await this.bookings.updateStatus(booking.id, booking.status, to);
    if (!updated) {
      throw new ConflictError('The booking was changed by someone else. Please refresh and try again.');
    }
    this.events.publish(bookingStatusChanged(updated, booking.status, this.now()));
    return updated;
  }
}
