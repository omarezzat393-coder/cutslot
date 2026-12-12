import { Server } from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';
import { AuthUser } from '../domain/types';
import { TokenService } from '../services/tokenService';
import { DeliveryStore } from './outbox';
import { BookingStatusChangedEvent } from './events';

const AUTH_TIMEOUT_MS = 5000;
const CLOSE_UNAUTHENTICATED = 4401;
const EVENT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** At-least-once delivery with per-user acknowledgements and durable retry. */
export class WebSocketNotifier {
  private readonly socketsByUser = new Map<number, Map<WebSocket,string>>();
  private readonly wss: WebSocketServer;
  private readonly timer: ReturnType<typeof setInterval>;
  private draining = false;
  private closed = false;
  constructor(server: Server, private readonly tokens: TokenService, private readonly store: DeliveryStore,
    private readonly isActive: (user: AuthUser) => Promise<boolean> = async () => true) {
    this.wss = new WebSocketServer({ server, path:'/ws', maxPayload:8192 });
    this.wss.on('connection', socket => this.authenticate(socket));
    this.timer = setInterval(() => void this.drain(),1000);
    this.timer.unref();
    server.on('close', () => this.close());
  }
  /** Observer wakes the durable outbox; polling also recovers missed wakeups and restarts. */
  handle = (_event: BookingStatusChangedEvent) => { void this.drain(); };
  close() { if (this.closed) return; this.closed = true; clearInterval(this.timer); for (const s of this.wss.clients) s.terminate(); this.wss.close(); }
  private async verified(token: string): Promise<AuthUser> {
    const user = this.tokens.verify(token);
    if (!await this.isActive(user)) throw new Error('Inactive account');
    return user;
  }
  private async drain() {
    if (this.draining || this.closed) return;
    this.draining = true;
    try {
      for (const delivery of await this.store.due()) {
        const sockets = this.socketsByUser.get(delivery.userId);
        let sent = false;
        for (const [socket,token] of sockets ?? []) {
          if (socket.readyState !== WebSocket.OPEN) continue;
          try { await this.verified(token); }
          catch { socket.close(CLOSE_UNAUTHENTICATED,'Session expired or inactive'); continue; }
          try {
            await new Promise<void>((resolve,reject) => socket.send(JSON.stringify(delivery.payload), error => error ? reject(error) : resolve()));
            sent = true;
          } catch (error) { console.error(`Notification ${delivery.eventId} send failed`,error); }
        }
        if (!sent) console.info(`Notification ${delivery.eventId} awaiting delivery to user ${delivery.userId}.`);
        else if (delivery.attempts > 0) console.info(`Retrying notification ${delivery.eventId} for user ${delivery.userId}.`);
        // Socket send is not proof of receipt. Keep the row until that recipient ACKs it.
        await this.store.defer(delivery);
      }
    } catch (error) { console.error('Notification retry failed; will try again:',error); }
    finally { this.draining = false; }
  }
  private authenticate(socket: WebSocket) {
    socket.on('error', error => console.error('WebSocket error:',error.message));
    const timer = setTimeout(() => socket.close(CLOSE_UNAUTHENTICATED,'Authentication timeout'),AUTH_TIMEOUT_MS);
    socket.on('close',() => clearTimeout(timer));
    socket.once('message', async raw => {
      try {
        const message = JSON.parse(raw.toString());
        if (message.type !== 'auth' || typeof message.token !== 'string') throw new Error('Invalid authentication');
        const token = message.token as string;
        const user = await this.verified(token);
        clearTimeout(timer);
        if (socket.readyState !== WebSocket.OPEN) return;
        const sockets = this.socketsByUser.get(user.id) ?? new Map<WebSocket,string>();
        sockets.set(socket,token); this.socketsByUser.set(user.id,sockets);
        socket.on('close', () => { sockets.delete(socket); if (!sockets.size) this.socketsByUser.delete(user.id); });
        socket.on('message', async data => {
          try {
            const ack = JSON.parse(data.toString());
            if (ack.type !== 'booking.ack' || typeof ack.eventId !== 'string' || !EVENT_ID.test(ack.eventId)) return;
            await this.verified(token);
            await this.store.acknowledge(ack.eventId,user.id);
          } catch (error) { console.error('Notification acknowledgement failed:',error); }
        });
        socket.send(JSON.stringify({type:'auth.ok'}));
        await this.store.expedite(user.id);
        void this.drain();
      } catch { clearTimeout(timer); socket.close(CLOSE_UNAUTHENTICATED,'Invalid token or account'); }
    });
  }
}
