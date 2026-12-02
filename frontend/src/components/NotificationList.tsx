import { formatDateTime } from '../format';
import { BookingEvent } from '../types';

function describe(event: BookingEvent): string {
  const what = `${event.serviceName} on ${formatDateTime(event.startsAt)}`;
  return event.previousStatus === null
    ? `New booking: ${what} is ${event.newStatus}.`
    : `${what} changed from ${event.previousStatus} to ${event.newStatus}.`;
}

export function NotificationList({ events }: { events: BookingEvent[] }) {
  if (events.length === 0) return null;

  return (
    <section className="card notifications" aria-live="polite">
      <h2>Live updates</h2>
      <ul>
        {events.map((event) => (
          <li key={event.eventId}>{describe(event)}</li>
        ))}
      </ul>
    </section>
  );
}
