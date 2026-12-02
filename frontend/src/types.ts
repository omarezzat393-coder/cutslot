export type Role = 'CUSTOMER' | 'STAFF' | 'ADMIN';
export type BookingStatus = 'PENDING' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED';

export interface Session {
  token: string;
  userId: number;
  name: string;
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
  startsAt: string;
  staffName: string;
}

export interface Booking {
  id: number;
  serviceName: string;
  customerName: string;
  staffName: string;
  startsAt: string;
  status: BookingStatus;
  price: number;
}

export interface BookingEvent {
  eventId: string;
  type: 'booking.status_changed';
  bookingId: number;
  previousStatus: BookingStatus | null;
  newStatus: BookingStatus;
  serviceName: string;
  startsAt: string;
}
