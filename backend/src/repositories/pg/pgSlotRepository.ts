import { Pool } from 'pg';
import { Slot } from '../../domain/types';
import { SlotRepository } from '../interfaces';

const SELECT_SLOT = `
  SELECT sl.id, sl.service_id, sl.starts_at, sl.assigned_staff_id, staff.name AS staff_name
  FROM availability_slots sl
  JOIN users staff ON staff.id = sl.assigned_staff_id`;

function toSlot(row: any): Slot {
  return {
    id: row.id,
    serviceId: row.service_id,
    startsAt: row.starts_at,
    assignedStaffId: row.assigned_staff_id,
    staffName: row.staff_name,
  };
}

export class PgSlotRepository implements SlotRepository {
  constructor(private readonly pool: Pool) {}

  async findById(id: number): Promise<Slot | null> {
    const result = await this.pool.query(`${SELECT_SLOT} WHERE sl.id = $1 AND sl.active AND staff.active AND staff.role = 'STAFF'`, [id]);
    return result.rows[0] ? toSlot(result.rows[0]) : null;
  }

  async findFreeByService(serviceId: number, after: Date): Promise<Slot[]> {
    // Declarative: we describe WHICH slots we want and let the database work out how.
    const result = await this.pool.query(
      `${SELECT_SLOT}
       WHERE sl.service_id = $1 AND sl.active AND staff.active AND staff.role = 'STAFF'
         AND sl.starts_at > $2
         AND NOT EXISTS (
           SELECT 1 FROM bookings b
           WHERE b.slot_id = sl.id AND b.status IN ('PENDING', 'CONFIRMED')
         )
       ORDER BY sl.starts_at`,
      [serviceId, after],
    );
    return result.rows.map(toSlot);
  }
}
