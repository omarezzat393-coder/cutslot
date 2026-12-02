import { createServer } from 'node:http';
import { createApp } from './app';
import { loadConfig } from './config/env';
import { EnvFeatureFlags } from './config/featureFlags';
import { applySchema, createPool } from './db/pool';
import { InProcessEventBus } from './notifications/eventBus';
import { WebSocketNotifier } from './notifications/webSocketNotifier';
import { PgBookingRepository } from './repositories/pg/pgBookingRepository';
import { PgServiceRepository } from './repositories/pg/pgServiceRepository';
import { PgSlotRepository } from './repositories/pg/pgSlotRepository';
import { PgUserRepository } from './repositories/pg/pgUserRepository';
import { AuthService } from './services/authService';
import { BookingService } from './services/bookingService';
import { CatalogService } from './services/catalogService';
import { JwtTokenService } from './services/tokenService';

/**
 * Composition root: the one place where concrete classes are chosen and wired together.
 * Data access layer -> service layer -> presentation layer.
 */
async function main(): Promise<void> {
  const config = loadConfig();
  const pool = createPool(config.databaseUrl);
  await applySchema(pool);

  // Data access layer
  const users = new PgUserRepository(pool);
  const services = new PgServiceRepository(pool);
  const slots = new PgSlotRepository(pool);
  const bookings = new PgBookingRepository(pool);

  // Service layer
  const eventBus = new InProcessEventBus();
  const tokenService = new JwtTokenService(config.jwtSecret, config.jwtExpiresInSeconds);
  const authService = new AuthService(users, tokenService);
  const catalogService = new CatalogService(services, slots);
  const bookingService = new BookingService(bookings, services, slots, new EnvFeatureFlags(), eventBus);

  // Presentation layer: REST API + WebSocket notifications on the same port
  const app = createApp({ authService, tokenService, catalogService, bookingService });
  const server = createServer(app);
  const notifier = new WebSocketNotifier(server, tokenService);
  eventBus.subscribe(notifier.handle);

  server.listen(config.port, () => {
    console.log(`CutSlot API listening on http://localhost:${config.port}`);
  });
}

main().catch((error) => {
  console.error('Failed to start the server:', error);
  process.exit(1);
});
