import { FeatureFlags, FlagName } from '../../src/config/featureFlags';
import { ACTIVE_STATUSES } from '../../src/domain/bookingStatus';
import { SlotAlreadyBookedError } from '../../src/domain/errors';
import { Booking, BookingStatus, NewBooking, Service, Slot, User } from '../../src/domain/types';
import { BookingEventPublisher, BookingStatusChangedEvent } from '../../src/notifications/events';
import {
  BookingRepository,
  ServiceRepository,
  SlotRepository,
  UserRepository,
} from '../../src/repositories/interfaces';

/** In-memory stand-ins for the PostgreSQL repositories, used by unit and API tests. */

export class InMemoryUserRepository implements UserRepository {
  constructor(public users: User[] = []) {}

  async findByEmail(email: string): Promise<User | null> {
    return this.users.find((user) => user.email === email.toLowerCase()) ?? null;
  }
}

export class InMemoryServiceRepository implements ServiceRepository {
  constructor(public services: Service[] = []) {}

  async findAll(): Promise<Service[]> {
    return [...this.services];
  }

  async findAllActive(): Promise<Service[]> {
    return this.services.filter((service) => service.active);
  }

  async findById(id: number): Promise<Service | null> {
    return this.services.find((service) => service.id === id) ?? null;
  }

  async setActive(id: number, active: boolean): Promise<Service | null> {
    const service = await this.findById(id);
    if (service) service.active = active;
    return service;
  }
}

export class InMemoryBookingRepository implements BookingRepository {
  bookings: Booking[] = [];
  private nextId = 1;

  constructor(
    private readonly services: InMemoryServiceRepository,
    private readonly slots: Slot[],
    private readonly users: User[],
  ) {}

  async create(input: NewBooking): Promise<Booking> {
    const slotIsTaken = this.bookings.some(
      (booking) => booking.slotId === input.slotId && ACTIVE_STATUSES.includes(booking.status),
    );
    if (slotIsTaken) throw new SlotAlreadyBookedError();

    const slot = this.slots.find((candidate) => candidate.id === input.slotId)!;
    const booking: Booking = {
      ...input,
      id: this.nextId++,
      createdAt: new Date(),
      serviceName: this.services.services.find((service) => service.id === input.serviceId)!.name,
      customerName: this.users.find((user) => user.id === input.userId)?.name ?? 'Unknown',
      assignedStaffId: slot.assignedStaffId,
      staffName: slot.staffName,
    };
    this.bookings.push(booking);
    return { ...booking };
  }

  async findById(id: number): Promise<Booking | null> {
    const booking = this.bookings.find((candidate) => candidate.id === id);
    return booking ? { ...booking } : null;
  }

  async findByCustomer(userId: number): Promise<Booking[]> {
    return this.bookings.filter((booking) => booking.userId === userId);
  }

  async findByStaff(staffId: number): Promise<Booking[]> {
    return this.bookings.filter((booking) => booking.assignedStaffId === staffId);
  }

  async findAll(): Promise<Booking[]> {
    return [...this.bookings];
  }

  async updateStatus(id: number, from: BookingStatus, to: BookingStatus): Promise<Booking | null> {
    const booking = this.bookings.find((candidate) => candidate.id === id && candidate.status === from);
    if (!booking) return null;
    booking.status = to;
    return { ...booking };
  }
}

export class InMemorySlotRepository implements SlotRepository {
  constructor(
    public slots: Slot[],
    private readonly bookings: () => Booking[],
  ) {}

  async findById(id: number): Promise<Slot | null> {
    return this.slots.find((slot) => slot.id === id) ?? null;
  }

  async findFreeByService(serviceId: number, after: Date): Promise<Slot[]> {
    const takenSlotIds = this.bookings()
      .filter((booking) => ACTIVE_STATUSES.includes(booking.status))
      .map((booking) => booking.slotId);
    return this.slots.filter(
      (slot) => slot.serviceId === serviceId && slot.startsAt > after && !takenSlotIds.includes(slot.id),
    );
  }
}

/** Feature flags the test can switch, or make fail, on demand. */
export class FakeFeatureFlags implements FeatureFlags {
  constructor(private readonly values: Partial<Record<FlagName, boolean>> = {}) {}

  set(flag: FlagName, enabled: boolean): void {
    this.values[flag] = enabled;
  }

  isEnabled(flag: FlagName): boolean {
    return this.values[flag] ?? false;
  }
}

/** Records published events so tests can assert on them. */
export class RecordingEventPublisher implements BookingEventPublisher {
  events: BookingStatusChangedEvent[] = [];

  publish(event: BookingStatusChangedEvent): void {
    this.events.push(event);
  }
}
