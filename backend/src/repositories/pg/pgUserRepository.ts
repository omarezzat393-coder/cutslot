import { Pool } from 'pg';
import { User } from '../../domain/types';
import { UserRepository } from '../interfaces';

export class PgUserRepository implements UserRepository {
  constructor(private readonly pool: Pool) {}

  async findByEmail(email: string): Promise<User | null> {
    const result = await this.pool.query(
      'SELECT id, email, name, password_hash, role FROM users WHERE email = $1',
      [email.toLowerCase()],
    );
    const row = result.rows[0];
    if (!row) return null;
    return {
      id: row.id,
      email: row.email,
      name: row.name,
      passwordHash: row.password_hash,
      role: row.role,
    };
  }
}
