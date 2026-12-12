import { Pool } from 'pg';
import { Service } from '../../domain/types';
import { ServiceRepository } from '../interfaces';

const COLUMNS = 'id, name, duration_minutes, base_price, active';

function toService(row: any): Service {
  return {
    id: row.id,
    name: row.name,
    durationMinutes: row.duration_minutes,
    basePrice: Number(row.base_price), // NUMERIC arrives as a string
    active: row.active,
  };
}

export class PgServiceRepository implements ServiceRepository {
  constructor(private readonly pool: Pool) {}

  async findAll(): Promise<Service[]> {
    const result = await this.pool.query(`SELECT ${COLUMNS} FROM services ORDER BY name`);
    return result.rows.map(toService);
  }

  async findAllActive(): Promise<Service[]> {
    const result = await this.pool.query(`SELECT ${COLUMNS} FROM services WHERE active ORDER BY name`);
    return result.rows.map(toService);
  }

  async findById(id: number): Promise<Service | null> {
    const result = await this.pool.query(`SELECT ${COLUMNS} FROM services WHERE id = $1`, [id]);
    return result.rows[0] ? toService(result.rows[0]) : null;
  }

  async setActive(id: number, active: boolean): Promise<Service | null> {
    const result = await this.pool.query(
      `UPDATE services SET active = $2 WHERE id = $1 RETURNING ${COLUMNS}`,
      [id, active],
    );
    return result.rows[0] ? toService(result.rows[0]) : null;
  }
}
