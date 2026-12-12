import { randomUUID } from 'node:crypto';
import { Booking, BookingStatus } from '../domain/types';

export const persistedEvent = Symbol('persistedBookingEvent');

export interface BookingStatusChangedEvent {
  /** Unique per event. Receivers use it to ignore a message that is delivered twice. */
  eventId: string;
  type: 'booking.status_changed';
  bookingId: number;
  previousStatus: BookingStatus | null;
  newStatus: BookingStatus;
  serviceName: string;
  startsAt: Date;
  customerId: number;
  staffId: number;
  occurredAt: Date;
}

export type BookingEventHandler = (event: BookingStatusChangedEvent) => void | Promise<void>;

/** What the booking service needs: somewhere to announce that a status changed. */
export interface BookingEventPublisher {
  publish(event: BookingStatusChangedEvent): void;
}

export function bookingStatusChanged(
  booking: Booking,
  previousStatus: BookingStatus | null,
  occurredAt: Date,
): BookingStatusChangedEvent {
  const saved = (booking as Booking & { [persistedEvent]?: BookingStatusChangedEvent })[persistedEvent];
  if (saved) return saved;
  return {
    eventId: randomUUID(),
    type: 'booking.status_changed',
    bookingId: booking.id,
    previousStatus,
    newStatus: booking.status,
    serviceName: booking.serviceName,
    startsAt: booking.startsAt,
    customerId: booking.userId,
    staffId: booking.assignedStaffId,
    occurredAt,
  };
}
