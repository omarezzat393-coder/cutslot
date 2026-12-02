import { Server } from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';
import { TokenService } from '../services/tokenService';
import { BookingStatusChangedEvent } from './events';

const AUTH_TIMEOUT_MS = 5000;
const CLOSE_UNAUTHENTICATED = 4401;

/**
 * Pushes booking status changes to connected browsers over WebSocket (path /ws).
 * A browser must send {"type":"auth","token":"<jwt>"} as its first message; until then
 * it receives nothing. Each user only receives events about their own bookings.
 */
export class WebSocketNotifier {
  private readonly socketsByUser = new Map<number, Set<WebSocket>>();

  constructor(
    server: Server,
    private readonly tokens: TokenService,
  ) {
    const webSocketServer = new WebSocketServer({ server, path: '/ws' });
    webSocketServer.on('connection', (socket) => this.awaitAuthentication(socket));
  }

  /** Event-bus subscriber. Sends the event to the customer and to the assigned barber. */
  handle = (event: BookingStatusChangedEvent): void => {
    const recipients = new Set([event.customerId, event.staffId]);
    const message = JSON.stringify(event);

    recipients.forEach((userId) => {
      const openSockets = [...(this.socketsByUser.get(userId) ?? [])].filter(
        (socket) => socket.readyState === WebSocket.OPEN,
      );
      if (openSockets.length === 0) {
        console.info(`Event ${event.eventId} not delivered: user ${userId} is offline.`);
        return;
      }
      openSockets.forEach((socket) => socket.send(message));
    });
  };

  private awaitAuthentication(socket: WebSocket): void {
    const timeout = setTimeout(() => socket.close(CLOSE_UNAUTHENTICATED, 'Authentication timeout'), AUTH_TIMEOUT_MS);

    socket.once('message', (data) => {
      clearTimeout(timeout);
      try {
        const { token } = JSON.parse(data.toString());
        const user = this.tokens.verify(token);
        this.register(user.id, socket);
        socket.send(JSON.stringify({ type: 'auth.ok' }));
      } catch {
        socket.close(CLOSE_UNAUTHENTICATED, 'Invalid token');
      }
    });
  }

  private register(userId: number, socket: WebSocket): void {
    const sockets = this.socketsByUser.get(userId) ?? new Set<WebSocket>();
    sockets.add(socket);
    this.socketsByUser.set(userId, sockets);

    socket.on('close', () => {
      sockets.delete(socket);
      if (sockets.size === 0) this.socketsByUser.delete(userId);
    });
  }
}
