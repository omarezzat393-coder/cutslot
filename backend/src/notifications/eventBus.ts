import { BookingEventHandler, BookingEventPublisher, BookingStatusChangedEvent } from './events';

/**
 * Observer pattern: the booking service publishes an event without knowing who listens.
 * Today the only subscriber is the WebSocket notifier; an email sender could subscribe
 * later without touching the booking code (open/closed principle).
 *
 * Handlers run asynchronously, after the HTTP response path has moved on, and a failing
 * handler is only logged. A notification problem therefore never undoes a saved booking.
 */
export class InProcessEventBus implements BookingEventPublisher {
  private readonly handlers: BookingEventHandler[] = [];

  subscribe(handler: BookingEventHandler): void {
    this.handlers.push(handler);
  }

  publish(event: BookingStatusChangedEvent): void {
    this.handlers.forEach((handler) => {
      setImmediate(async () => {
        try {
          await handler(event);
        } catch (error) {
          console.error(`Notification for event ${event.eventId} failed:`, error);
        }
      });
    });
  }
}
