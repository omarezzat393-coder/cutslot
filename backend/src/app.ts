import express, { Express } from 'express';
import { AdminService } from './services/adminService';
import { adminController } from './controllers/adminController';
import { AuthUser } from './domain/types';
import { authController } from './controllers/authController';
import { bookingController } from './controllers/bookingController';
import { serviceController } from './controllers/serviceController';
import { authenticate } from './middleware/auth';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { AuthService } from './services/authService';
import { BookingService } from './services/bookingService';
import { CatalogService } from './services/catalogService';
import { TokenService } from './services/tokenService';

export interface AppDependencies {
  authService: AuthService;
  tokenService: TokenService;
  catalogService: CatalogService;
  bookingService: BookingService;
  adminService?: AdminService;
  isActiveUser?: (user: AuthUser) => Promise<boolean>;
}

/**
 * Builds the Express app from ready-made services (dependency injection).
 * The server passes PostgreSQL-backed services; the API tests pass in-memory ones.
 */
export function createApp(deps: AppDependencies): Express {
  const app = express();
  app.use(express.json());

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  // Public
  app.use('/auth', authController(deps.authService));

  // Protected: a valid token is required for everything below
  const requireLogin = authenticate(deps.tokenService, deps.isActiveUser);
  if (deps.adminService) app.use('/admin', requireLogin, adminController(deps.adminService));
  app.use('/services', requireLogin, serviceController(deps.catalogService));
  app.use('/bookings', requireLogin, bookingController(deps.bookingService));

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
