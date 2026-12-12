import { Pool, PoolClient } from 'pg';
import { ConflictError, NotFoundError } from '../../domain/errors';
import { Service } from '../../domain/types';
import { AdminRepository, ManagedSlot, ServiceInput, SlotInput, StaffAccount, StaffWrite } from '../../services/adminService';

const service = (r: any): Service => ({ id: r.id, name: r.name, durationMinutes: r.duration_minutes, basePrice: Number(r.base_price), active: r.active });
const staff = (r: any): StaffAccount => ({ id: r.id, name: r.name, email: r.email, active: r.active });
const slot = (r: any): ManagedSlot => ({ id: r.id, serviceId: r.service_id, assignedStaffId: r.assigned_staff_id, startsAt: r.starts_at, active: r.active, serviceName: r.service_name, staffName: r.staff_name, hasBookings: r.has_bookings });
const SLOT_SELECT = `SELECT sl.*, s.name AS service_name, u.name AS staff_name,
 EXISTS (SELECT 1 FROM bookings b WHERE b.slot_id=sl.id) AS has_bookings
 FROM availability_slots sl JOIN services s ON s.id=sl.service_id JOIN users u ON u.id=sl.assigned_staff_id`;

export class PgAdminRepository implements AdminRepository {
  constructor(private readonly pool: Pool) {}
  private async transaction<T>(work: (c: PoolClient) => Promise<T>): Promise<T> {
    const c = await this.pool.connect();
    try { await c.query('BEGIN'); const result = await work(c); await c.query('COMMIT'); return result; }
    catch (e) {
      await c.query('ROLLBACK');
      if ((e as {code?: string}).code === '23505') throw new ConflictError('The name, email or barber time is already in use.');
      throw e;
    } finally { c.release(); }
  }
  saveService(id: number | null, input: ServiceInput) {
    return this.transaction(async c => {
      const args = [input.name, input.durationMinutes, input.basePrice, input.active];
      const r = id === null
        ? await c.query('INSERT INTO services(name,duration_minutes,base_price,active) VALUES($1,$2,$3,$4) RETURNING *', args)
        : await c.query('UPDATE services SET name=$1,duration_minutes=$2,base_price=$3,active=$4 WHERE id=$5 RETURNING *', [...args,id]);
      return r.rows[0] ? service(r.rows[0]) : null;
    });
  }
  async listStaff() {
    const r = await this.pool.query("SELECT id,name,email,active FROM users WHERE role='STAFF' ORDER BY name,id");
    return r.rows.map(staff);
  }
  saveStaff(id: number | null, input: StaffWrite) {
    return this.transaction(async c => {
      if (id === null) {
        const r = await c.query("INSERT INTO users(name,email,password_hash,role,active) VALUES($1,$2,$3,'STAFF',$4) RETURNING id,name,email,active", [input.name,input.email,input.passwordHash,input.active]);
        return staff(r.rows[0]);
      }
      const locked = await c.query("SELECT id FROM users WHERE id=$1 AND role='STAFF' FOR UPDATE", [id]);
      if (!locked.rowCount) return null;
      if (!input.active) {
        const r = await c.query("SELECT 1 FROM bookings b JOIN availability_slots sl ON sl.id=b.slot_id WHERE sl.assigned_staff_id=$1 AND b.status IN ('PENDING','CONFIRMED') LIMIT 1", [id]);
        if (r.rowCount) throw new ConflictError('Resolve this barber’s active bookings before deactivating the account.');
      }
      const r = await c.query("UPDATE users SET name=$1,email=$2,active=$3,password_hash=COALESCE($4,password_hash) WHERE id=$5 RETURNING id,name,email,active", [input.name,input.email,input.active,input.passwordHash ?? null,id]);
      return staff(r.rows[0]);
    });
  }
  async listSlots() { const r = await this.pool.query(`${SLOT_SELECT} ORDER BY sl.starts_at,sl.id`); return r.rows.map(slot); }
  saveSlot(id: number | null, input: SlotInput) {
    return this.transaction(async c => {
      if (id !== null) {
        const locked = await c.query('SELECT id FROM availability_slots WHERE id=$1 FOR UPDATE', [id]);
        if (!locked.rowCount) return null;
        const used = await c.query('SELECT 1 FROM bookings WHERE slot_id=$1 LIMIT 1', [id]);
        if (used.rowCount) throw new ConflictError('A slot with booking history cannot be edited or deleted.');
      }
      const s = await c.query('SELECT id FROM services WHERE id=$1 FOR SHARE', [input.serviceId]);
      if (!s.rowCount) throw new NotFoundError('Service not found.');
      const u = await c.query("SELECT id FROM users WHERE id=$1 AND role='STAFF' AND active FOR SHARE", [input.assignedStaffId]);
      if (!u.rowCount) throw new ConflictError('Select an active barber.');
      const args = [input.serviceId,input.assignedStaffId,input.startsAt,input.active];
      const r = id === null
        ? await c.query('INSERT INTO availability_slots(service_id,assigned_staff_id,starts_at,active) VALUES($1,$2,$3,$4) RETURNING id', args)
        : await c.query('UPDATE availability_slots SET service_id=$1,assigned_staff_id=$2,starts_at=$3,active=$4 WHERE id=$5 RETURNING id', [...args,id]);
      const result = await c.query(`${SLOT_SELECT} WHERE sl.id=$1`, [r.rows[0].id]);
      return slot(result.rows[0]);
    });
  }
  deleteSlot(id: number) {
    return this.transaction(async c => {
      const locked = await c.query('SELECT id FROM availability_slots WHERE id=$1 FOR UPDATE', [id]);
      if (!locked.rowCount) return false;
      const used = await c.query('SELECT 1 FROM bookings WHERE slot_id=$1 LIMIT 1', [id]);
      if (used.rowCount) throw new ConflictError('A slot with booking history cannot be edited or deleted.');
      await c.query('DELETE FROM availability_slots WHERE id=$1', [id]);
      return true;
    });
  }
}
