import { AuthUser, Booking } from '../domain/types';

/**
 * Who may do what with a booking. Pure functions with no database or HTTP knowledge,
 * so each rule can be read and unit-tested on its own.
 */

const isOwner = (user: AuthUser, booking: Booking) => user.role === 'CUSTOMER' && booking.userId === user.id;

const isAssignedBarber = (user: AuthUser, booking: Booking) =>
  user.role === 'STAFF' && booking.assignedStaffId === user.id;

const isAdmin = (user: AuthUser) => user.role === 'ADMIN';

/** BR4 - a customer sees only their own bookings; a barber sees only bookings assigned to them. */
export function canView(user: AuthUser, booking: Booking): boolean {
  return isAdmin(user) || isOwner(user, booking) || isAssignedBarber(user, booking);
}

/** BR4 - a customer can cancel only their own booking. */
export function canCancel(user: AuthUser, booking: Booking): boolean {
  return isOwner(user, booking);
}

/** BR5 - only the assigned barber or an admin can confirm or complete a booking. */
export function canConfirmOrComplete(user: AuthUser, booking: Booking): boolean {
  return isAdmin(user) || isAssignedBarber(user, booking);
}
