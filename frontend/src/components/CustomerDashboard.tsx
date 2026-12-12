import { useState } from 'react';
import { api } from '../api';
import { formatDateTime, formatPrice } from '../format';
import { useAsyncData } from '../hooks/useAsyncData';
import { Booking, Service, Slot } from '../types';
import { BookingTable } from './BookingTable';

interface Props {
  token: string;
  /** Changes whenever a live notification arrives, which triggers a reload. */
  refreshKey: number;
}

const CANCELLABLE = ['PENDING', 'CONFIRMED'];

export function CustomerDashboard({ token, refreshKey }: Props) {
  const [selected, setSelected] = useState<Service | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const services = useAsyncData<Service[]>(() => api.listServices(token), [], token);
  const slots = useAsyncData<Slot[]>(
    () => (selected ? api.listFreeSlots(token, selected.id) : Promise.resolve([])),
    [],
    `${selected?.id}-${refreshKey}`,
  );
  const bookings = useAsyncData<Booking[]>(() => api.listBookings(token), [], refreshKey);

  async function run(action: () => Promise<unknown>, success: string) {
    try {
      await action();
      setMessage(success);
    } catch (failure) {
      setMessage(failure instanceof Error ? failure.message : 'Something went wrong.');
    }
    await Promise.all([slots.reload(), bookings.reload()]);
  }

  const book = (slot: Slot) =>
    run(() => api.createBooking(token, selected!.id, slot.id), `Booked ${selected!.name} for ${formatDateTime(slot.startsAt)}.`);

  const cancel = (booking: Booking) => run(() => api.cancelBooking(token, booking.id), 'Booking cancelled.');

  return (
    <>
      {message && <p className="banner">{message}</p>}

      <section className="card">
        <h2>1. Choose a service</h2>
        {services.error && <p className="error">{services.error}</p>}
        <div className="choices">
          {services.data.map((service) => (
            <button
              key={service.id}
              className={service.id === selected?.id ? 'choice selected' : 'choice'}
              onClick={() => setSelected(service)}
            >
              <strong>{service.name}</strong>
              <span>
                {service.durationMinutes} min · {formatPrice(service.basePrice)}
              </span>
            </button>
          ))}
        </div>
      </section>

      {selected && (
        <section className="card">
          <h2>2. Pick a free slot for {selected.name}</h2>
          {slots.error && <p className="error">{slots.error}</p>}
          {slots.data.length === 0 && !slots.error && <p className="muted">No free slots right now.</p>}
          <div className="choices">
            {slots.data.map((slot) => (
              <button key={slot.id} className="choice" onClick={() => book(slot)}>
                <strong>{formatDateTime(slot.startsAt)}</strong>
                <span>with {slot.staffName}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="card">
        <h2>My bookings</h2>
        {bookings.error && <p className="error">{bookings.error}</p>}
        <BookingTable
          bookings={bookings.data}
          emptyMessage="You have no bookings yet."
          renderActions={(booking) =>
            CANCELLABLE.includes(booking.status) && new Date(booking.startsAt) > new Date() && (
              <button className="secondary" onClick={() => cancel(booking)}>
                Cancel
              </button>
            )
          }
        />
      </section>
    </>
  );
}
