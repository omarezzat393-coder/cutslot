export type Role = 'CUSTOMER' | 'STAFF' | 'ADMIN';

export type BookingStatus = 'PENDING' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED';

/** The logged-in user, as carried inside the verified token. */
export interface AuthUser {
  id: number;
  role: Role;
}

export interface User {
  id: number;
  email: string;
  name: string;
  passwordHash: string;
  role: Role;
}

export interface Service {
  id: number;
  name: string;
  durationMinutes: number;
  basePrice: number;
  active: boolean;
}

export interface Slot {
  id: number;
  serviceId: number;
  startsAt: Date;
  assignedStaffId: number;
  staffName: string;
}

export interface Booking {
  id: number;
  userId: number;
  serviceId: number;
  slotId: number;
  startsAt: Date;
  status: BookingStatus;
  /** Copy of the service price at booking time (BR6). */
  price: number;
  createdAt: Date;
  // Read-only details joined in for display and permission checks.
  serviceName: string;
  customerName: string;
  assignedStaffId: number;
  staffName: string;
}

export interface NewBooking {
  userId: number;
  serviceId: number;
  slotId: number;
  startsAt: Date;
  status: BookingStatus;
  price: number;
}
