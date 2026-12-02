import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Pool } from 'pg';

export function createPool(databaseUrl: string): Pool {
  return new Pool({ connectionString: databaseUrl });
}

/** Creates the tables and indexes if they do not exist yet. */
export async function applySchema(pool: Pool): Promise<void> {
  const schema = readFileSync(join(__dirname, 'schema.sql'), 'utf8');
  await pool.query(schema);
}
