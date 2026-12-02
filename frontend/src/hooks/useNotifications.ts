import { useEffect, useRef, useState } from 'react';
import { BookingEvent } from '../types';

const MAX_SHOWN = 5;

/**
 * Opens a WebSocket for the logged-in user and returns the latest booking events.
 * Duplicate protection: every event has a unique eventId; an id we have already seen is ignored,
 * so a message delivered twice is shown (and acted on) only once.
 */
export function useNotifications(token: string): { events: BookingEvent[]; receivedCount: number } {
  const [events, setEvents] = useState<BookingEvent[]>([]);
  // Total number of distinct events received; screens use it as a "something changed" signal.
  const [receivedCount, setReceivedCount] = useState(0);
  const seenEventIds = useRef(new Set<string>());

  useEffect(() => {
    const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
    const socket = new WebSocket(`${protocol}://${window.location.host}/ws`);

    // The token goes in the first message, not in the URL, so it never lands in server logs.
    socket.onopen = () => socket.send(JSON.stringify({ type: 'auth', token }));

    socket.onmessage = (message) => {
      const event = JSON.parse(message.data);
      if (event.type !== 'booking.status_changed') return;
      if (seenEventIds.current.has(event.eventId)) return;
      seenEventIds.current.add(event.eventId);
      setEvents((previous) => [event, ...previous].slice(0, MAX_SHOWN));
      setReceivedCount((count) => count + 1);
    };

    return () => socket.close();
  }, [token]);

  return { events, receivedCount };
}
