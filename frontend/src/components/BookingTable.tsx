import { ReactNode } from 'react';
import { formatDateTime, formatPrice } from '../format';
import { Booking } from '../types';

interface Props {
  bookings: Booking[];
  emptyMessage: string;
  /** Each dashboard decides which buttons a booking gets. */
  renderActions: (booking: Booking) => ReactNode;
}

export function BookingTable({ bookings, emptyMessage, renderActions }: Props) {
  if (bookings.length === 0) {
    return <p className="muted">{emptyMessage}</p>;
  }

  return (
    <table>
      <thead>
        <tr>
          <th>Service</th>
          <th>When</th>
          <th>Customer</th>
          <th>Barber</th>
          <th>Price</th>
          <th>Status</th>
          <th></th>
        </tr>
      </thead>
      <tbody>
        {bookings.map((booking) => (
          <tr key={booking.id}>
            <td>{booking.serviceName}</td>
            <td>{formatDateTime(booking.startsAt)}</td>
            <td>{booking.customerName}</td>
            <td>{booking.staffName}</td>
            <td>{formatPrice(booking.price)}</td>
            <td>
              <span className={`status status-${booking.status.toLowerCase()}`}>{booking.status}</span>
            </td>
            <td className="actions">{renderActions(booking)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
