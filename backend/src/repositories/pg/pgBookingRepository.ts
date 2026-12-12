import { Pool } from 'pg';
import { ConflictError, NotFoundError, SlotAlreadyBookedError } from '../../domain/errors';
import { Booking, BookingStatus, NewBooking } from '../../domain/types';
import { BookingRepository } from '../interfaces';
import { bookingStatusChanged, persistedEvent } from '../../notifications/events';
import { enqueueEvent } from '../../notifications/outbox';

const UNIQUE_VIOLATION = '23505';

const SELECT_BOOKING = `
  SELECT b.id, b.user_id, b.service_id, b.slot_id, b.starts_at, b.status, b.price, b.created_at,
         s.name AS service_name,
         customer.name AS customer_name,
         sl.assigned_staff_id,
         staff.name AS staff_name
  FROM bookings b
  JOIN services s ON s.id = b.service_id
  JOIN availability_slots sl ON sl.id = b.slot_id
  JOIN users customer ON customer.id = b.user_id
  JOIN users staff ON staff.id = sl.assigned_staff_id`;

function toBooking(row: any): Booking {
  return {
    id: row.id,
    userId: row.user_id,
    serviceId: row.service_id,
    slotId: row.slot_id,
    startsAt: row.starts_at,
    status: row.status,
    price: Number(row.price),
    createdAt: row.created_at,
    serviceName: row.service_name,
    customerName: row.customer_name,
    assignedStaffId: row.assigned_staff_id,
    staffName: row.staff_name,
  };
}

export class PgBookingRepository implements BookingRepository {
  constructor(private readonly pool: Pool) {}

  /**
   * NFR3 / BR1 - a slot is never double-booked, even under simultaneous requests.
   * Imperative style: the steps and their order matter.
   *   1. open a transaction
   *   2. lock the slot row, so a second request for the same slot waits here
   *   3. insert the booking; the partial unique index rejects a second active booking
   *   4. commit, or roll back if anything went wrong
   */
  async create(booking: NewBooking): Promise<Booking> {
    return this.insertInTransaction(booking);
  }

  private async insertInTransaction(booking: NewBooking): Promise<Booking> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const locked = await client.query('SELECT * FROM availability_slots WHERE id = $1 FOR UPDATE', [booking.slotId]);
      const slot = locked.rows[0];
      if (!slot) throw new NotFoundError('Slot not found.');
      if (!slot.active || slot.service_id !== booking.serviceId || slot.starts_at <= new Date() || slot.starts_at.getTime() !== booking.startsAt.getTime()) throw new ConflictError('The slot has changed or is no longer available.');
      const service = await client.query('SELECT active,base_price FROM services WHERE id=$1 FOR SHARE',[booking.serviceId]);
      if (!service.rows[0]?.active) throw new ConflictError('This service is not available for booking.');
      const staff = await client.query("SELECT id FROM users WHERE id=$1 AND role='STAFF' AND active FOR SHARE",[slot.assigned_staff_id]);
      if (!staff.rowCount) throw new ConflictError('This barber is not available.');
      const inserted = await client.query(
        `INSERT INTO bookings (user_id, service_id, slot_id, starts_at, status, price)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING id`,
        [booking.userId, booking.serviceId, booking.slotId, booking.startsAt, booking.status, service.rows[0].base_price],
      );
      const result = await client.query(`${SELECT_BOOKING} WHERE b.id=$1`, [inserted.rows[0].id]);
      const saved = toBooking(result.rows[0]);
      const event = bookingStatusChanged(saved,null,new Date());
      await enqueueEvent(client,event);
      Object.defineProperty(saved,persistedEvent,{value:event});
      await client.query('COMMIT');
      return saved;
    } catch (error) {
      await client.query('ROLLBACK');
      if ((error as { code?: string }).code === UNIQUE_VIOLATION) {
        throw new SlotAlreadyBookedError();
      }
      throw error;
    } finally {
      client.release();
    }
  }

  async findById(id: number): Promise<Booking | null> {
    const result = await this.pool.query(`${SELECT_BOOKING} WHERE b.id = $1`, [id]);
    return result.rows[0] ? toBooking(result.rows[0]) : null;
  }

  async findByCustomer(userId: number): Promise<Booking[]> {
    const result = await this.pool.query(`${SELECT_BOOKING} WHERE b.user_id = $1 ORDER BY b.starts_at`, [userId]);
    return result.rows.map(toBooking);
  }

  async findByStaff(staffId: number): Promise<Booking[]> {
    const result = await this.pool.query(
      `${SELECT_BOOKING} WHERE sl.assigned_staff_id = $1 ORDER BY b.starts_at`,
      [staffId],
    );
    return result.rows.map(toBooking);
  }

  async findAll(): Promise<Booking[]> {
    const result = await this.pool.query(`${SELECT_BOOKING} ORDER BY b.starts_at`);
    return result.rows.map(toBooking);
  }

  async updateStatus(id: number, from: BookingStatus, to: BookingStatus): Promise<Booking | null> {
    // "AND status = $2" makes the change atomic: if two requests race, only one row update succeeds.
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await client.query('UPDATE bookings SET status=$3 WHERE id=$1 AND status=$2 RETURNING id', [id,from,to]);
      const updated = result.rowCount === 1 ? (await client.query(`${SELECT_BOOKING} WHERE b.id=$1`,[id])).rows[0] : null;
      const saved = updated ? toBooking(updated) : null;
      if (saved) {
        const event = bookingStatusChanged(saved,from,new Date());
        await enqueueEvent(client,event);
        Object.defineProperty(saved,persistedEvent,{value:event});
      }
      await client.query('COMMIT');
      return saved;
    } catch (e) { await client.query('ROLLBACK'); throw e; } finally { client.release(); }
  }
}
