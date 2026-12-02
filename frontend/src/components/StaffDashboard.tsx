import { useState } from 'react';
import { api } from '../api';
import { useAsyncData } from '../hooks/useAsyncData';
import { Booking, Service } from '../types';
import { BookingTable } from './BookingTable';

interface Props {
  token: string;
  refreshKey: number;
  /** Admins use the same screen, plus service management. */
  isAdmin: boolean;
}

export function StaffDashboard({ token, refreshKey, isAdmin }: Props) {
  const [message, setMessage] = useState<string | null>(null);
  const bookings = useAsyncData<Booking[]>(() => api.listBookings(token), [], refreshKey);
  const services = useAsyncData<Service[]>(() => (isAdmin ? api.listServices(token) : Promise.resolve([])), [], token);

  async function run(action: () => Promise<unknown>, success: string) {
    try {
      await action();
      setMessage(success);
    } catch (failure) {
      setMessage(failure instanceof Error ? failure.message : 'Something went wrong.');
    }
    await Promise.all([bookings.reload(), services.reload()]);
  }

  return (
    <>
      {message && <p className="banner">{message}</p>}

      <section className="card">
        <h2>{isAdmin ? 'All bookings' : 'My schedule'}</h2>
        {bookings.error && <p className="error">{bookings.error}</p>}
        <BookingTable
          bookings={bookings.data}
          emptyMessage="No bookings yet."
          renderActions={(booking) => (
            <>
              {booking.status === 'PENDING' && (
                <button onClick={() => run(() => api.confirmBooking(token, booking.id), 'Booking confirmed.')}>
                  Confirm
                </button>
              )}
              {booking.status === 'CONFIRMED' && (
                <button onClick={() => run(() => api.completeBooking(token, booking.id), 'Booking completed.')}>
                  Complete
                </button>
              )}
            </>
          )}
        />
      </section>

      {isAdmin && (
        <section className="card">
          <h2>Services</h2>
          {services.error && <p className="error">{services.error}</p>}
          <ul className="service-list">
            {services.data.map((service) => (
              <li key={service.id}>
                <span>
                  {service.name} <em className="muted">({service.active ? 'active' : 'inactive'})</em>
                </span>
                <button
                  className="secondary"
                  onClick={() =>
                    run(
                      () => api.setServiceActive(token, service.id, !service.active),
                      `${service.name} is now ${service.active ? 'inactive' : 'active'}.`,
                    )
                  }
                >
                  {service.active ? 'Deactivate' : 'Activate'}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
