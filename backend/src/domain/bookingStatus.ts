import { BookingStatus } from './types';

/**
 * BR3 - valid status changes, written as data instead of if/else chains (declarative style).
 * To add a status later, add one line here; no other code has to change.
 */
const ALLOWED_TRANSITIONS: Record<BookingStatus, readonly BookingStatus[]> = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
};

/** Statuses that still occupy a slot. */
export const ACTIVE_STATUSES: readonly BookingStatus[] = ['PENDING', 'CONFIRMED'];

export function canTransition(from: BookingStatus, to: BookingStatus): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}

export function isFinal(status: BookingStatus): boolean {
  return ALLOWED_TRANSITIONS[status].length === 0;
}
