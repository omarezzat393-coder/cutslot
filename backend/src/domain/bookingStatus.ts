import { BookingStatus } from './types';

/**
 * BR3 - valid status changes, written as data instead of if/else chains (declarative style).
 * To add a status later, add one line here; no other code has to change.
 */
interface BookingState { canMoveTo(target: BookingStatus): boolean; final: boolean }
class TransitionState implements BookingState {
  constructor(private readonly allowed: readonly BookingStatus[]) {}
  canMoveTo(target: BookingStatus) { return this.allowed.includes(target); }
  get final() { return this.allowed.length === 0; }
}
const STATES: Record<BookingStatus, BookingState> = {
  PENDING: new TransitionState(['CONFIRMED','CANCELLED']),
  CONFIRMED: new TransitionState(['COMPLETED','CANCELLED']),
  COMPLETED: new TransitionState([]),
  CANCELLED: new TransitionState([]),
};

/** Statuses that still occupy a slot. */
export const ACTIVE_STATUSES: readonly BookingStatus[] = ['PENDING', 'CONFIRMED'];

export function canTransition(from: BookingStatus, to: BookingStatus): boolean {
  return STATES[from].canMoveTo(to);
}

export function isFinal(status: BookingStatus): boolean {
  return STATES[status].final;
}
