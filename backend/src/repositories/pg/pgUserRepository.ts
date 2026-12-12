import { Pool } from 'pg';
import { AuthUser, User } from '../../domain/types';
import { UserRepository } from '../interfaces';

export class PgUserRepository implements UserRepository {
  constructor(private readonly pool: Pool) {}

  async isActive(user: AuthUser): Promise<boolean> {
    const result = await this.pool.query('SELECT 1 FROM users WHERE id=$1 AND role=$2 AND active', [user.id,user.role]);
    return result.rowCount === 1;
  }

  async findByEmail(email: string): Promise<User | null> {
    const result = await this.pool.query(
      'SELECT id, email, name, password_hash, role FROM users WHERE email = $1 AND active',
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
