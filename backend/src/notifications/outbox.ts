import { Pool, PoolClient } from 'pg';
import { BookingStatusChangedEvent } from './events';

export interface Delivery { eventId: string; userId: number; payload: BookingStatusChangedEvent; attempts: number }
export interface DeliveryStore {
  due(): Promise<Delivery[]>;
  defer(delivery: Delivery): Promise<void>;
  acknowledge(eventId: string, userId: number): Promise<void>;
  expedite(userId: number): Promise<void>;
}

/** Called in the same transaction as the booking change, so a restart cannot lose an event. */
export async function enqueueEvent(client: PoolClient, event: BookingStatusChangedEvent): Promise<void> {
  for (const userId of new Set([event.customerId,event.staffId])) {
    await client.query('INSERT INTO notification_deliveries(event_id,user_id,payload) VALUES($1,$2,$3) ON CONFLICT DO NOTHING', [event.eventId,userId,JSON.stringify(event)]);
  }
}

export class PgDeliveryStore implements DeliveryStore {
  constructor(private readonly pool: Pool) {}
  async due() {
    const result = await this.pool.query('SELECT event_id,user_id,payload,attempts FROM notification_deliveries WHERE next_attempt_at<=now() ORDER BY next_attempt_at,created_at LIMIT 200');
    return result.rows.map(r => ({eventId:r.event_id,userId:r.user_id,payload:r.payload,attempts:r.attempts}));
  }
  async defer(delivery: Delivery) {
    const seconds = Math.min(60, 2 ** Math.min(delivery.attempts + 1, 6));
    await this.pool.query("UPDATE notification_deliveries SET attempts=attempts+1,next_attempt_at=now()+($3::int * interval '1 second') WHERE event_id=$1 AND user_id=$2", [delivery.eventId,delivery.userId,seconds]);
  }
  async acknowledge(eventId: string,userId: number) {
    await this.pool.query('DELETE FROM notification_deliveries WHERE event_id=$1 AND user_id=$2',[eventId,userId]);
  }
  async expedite(userId: number) {
    await this.pool.query('UPDATE notification_deliveries SET next_attempt_at=now() WHERE user_id=$1',[userId]);
  }
}
