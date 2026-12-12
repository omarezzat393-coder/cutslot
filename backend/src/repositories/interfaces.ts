import { Booking, BookingStatus, NewBooking, Service, Slot, User } from '../domain/types';

/**
 * The service layer depends on these interfaces, never on PostgreSQL directly
 * (dependency inversion). That is why the unit tests can swap in in-memory versions.
 */

export interface UserRepository {
  findByEmail(email: string): Promise<User | null>;
}

export interface ServiceRepository {
  findAll(): Promise<Service[]>;
  findAllActive(): Promise<Service[]>;
  findById(id: number): Promise<Service | null>;
  setActive(id: number, active: boolean): Promise<Service | null>;
}

export interface SlotRepository {
  findById(id: number): Promise<Slot | null>;
  /** Slots of a service that start after `after` and have no active booking. */
  findFreeByService(serviceId: number, after: Date): Promise<Slot[]>;
}

export interface BookingRepository {
  /** Throws SlotAlreadyBookedError if the slot already has an active booking. */
  create(booking: NewBooking): Promise<Booking>;
  findById(id: number): Promise<Booking | null>;
  findByCustomer(userId: number): Promise<Booking[]>;
  findByStaff(staffId: number): Promise<Booking[]>;
  findAll(): Promise<Booking[]>;
  /**
   * Changes the status only if it is still `from`.
   * Returns null if another request changed the booking first.
   */
  updateStatus(id: number, from: BookingStatus, to: BookingStatus): Promise<Booking | null>;
}
