import { loadConfig } from '../config/env';
import { applySchema, createPool } from './pool';

async function main(): Promise<void> {
  const pool = createPool(loadConfig().databaseUrl);
  try {
    await applySchema(pool);
    console.log('Database schema is up to date.');
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error('Migration failed:', error);
  process.exit(1);
});
