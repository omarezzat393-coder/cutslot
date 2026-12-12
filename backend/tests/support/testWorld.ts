import bcrypt from 'bcryptjs';
import { AdminService } from '../../src/services/adminService';
import { mockAdminRepository } from './adminMock';
import { createApp } from '../../src/app';
import { Service, Slot, User } from '../../src/domain/types';
import { AuthService } from '../../src/services/authService';
import { BookingService } from '../../src/services/bookingService';
import { CatalogService } from '../../src/services/catalogService';
import { JwtTokenService } from '../../src/services/tokenService';
import {
  FakeFeatureFlags,
  InMemoryBookingRepository,
  InMemoryServiceRepository,
  InMemorySlotRepository,
  InMemoryUserRepository,
  RecordingEventPublisher,
} from './inMemory';

export const TEST_PASSWORD = 'test-password';
export const NOW = new Date('2026-11-01T09:00:00Z');

const hours = (count: number) => count * 60 * 60 * 1000;

/**
 * A small, fixed barbershop used by the unit and API tests:
 * two customers, two barbers, an admin, one active and one inactive service,
 * two future slots and one slot in the past.
 */
export function createTestWorld() {
  const passwordHash = bcrypt.hashSync(TEST_PASSWORD, 4); // low cost keeps tests fast

  const omar: User = { id: 1, email: 'omar@test.local', name: 'Omar', passwordHash, role: 'CUSTOMER' };
  const sara: User = { id: 2, email: 'sara@test.local', name: 'Sara', passwordHash, role: 'CUSTOMER' };
  const karim: User = { id: 3, email: 'karim@test.local', name: 'Karim', passwordHash, role: 'STAFF' };
  const youssef: User = { id: 4, email: 'youssef@test.local', name: 'Youssef', passwordHash, role: 'STAFF' };
  const admin: User = { id: 5, email: 'admin@test.local', name: 'Admin', passwordHash, role: 'ADMIN' };
  const users = [omar, sara, karim, youssef, admin];

  const haircut: Service = { id: 1, name: 'Haircut', durationMinutes: 30, basePrice: 25, active: true };
  const paused: Service = { id: 2, name: 'Paused service', durationMinutes: 20, basePrice: 12, active: false };

  const slot = (id: number, serviceId: number, offsetMs: number): Slot => ({
    id,
    serviceId,
    startsAt: new Date(NOW.getTime() + offsetMs),
    assignedStaffId: karim.id,
    staffName: karim.name,
  });
  const futureSlot = slot(1, haircut.id, hours(24));
  const secondFutureSlot = slot(2, haircut.id, hours(25));
  const pastSlot = slot(3, haircut.id, -hours(1));
  const pausedServiceSlot = slot(4, paused.id, hours(24));
  const slots = [futureSlot, secondFutureSlot, pastSlot, pausedServiceSlot];

  const clock = { now: NOW };
  const now = () => clock.now;

  const serviceRepository = new InMemoryServiceRepository([haircut, paused]);
  const bookingRepository = new InMemoryBookingRepository(serviceRepository, slots, users);
  const slotRepository = new InMemorySlotRepository(slots, () => bookingRepository.bookings);
  const flags = new FakeFeatureFlags();
  const events = new RecordingEventPublisher();

  const tokenService = new JwtTokenService('test-secret', 3600);
  const authService = new AuthService(new InMemoryUserRepository(users), tokenService);
  const catalogService = new CatalogService(serviceRepository, slotRepository, now);
  const bookingService = new BookingService(bookingRepository, serviceRepository, slotRepository, flags, events, now);
  const adminRepository = mockAdminRepository();
  const adminService = new AdminService(adminRepository, now);
  const app = createApp({ authService, tokenService, catalogService, bookingService, adminService });

  const authUser = (user: User) => ({ id: user.id, role: user.role });
  const tokenFor = (user: User) => tokenService.sign(authUser(user));

  return {
    app,
    adminRepository,
    catalogService,
    tokenService,
    authService,
    clock,
    users: { omar, sara, karim, youssef, admin },
    services: { haircut, paused },
    slots: { futureSlot, secondFutureSlot, pastSlot, pausedServiceSlot },
    bookingService,
    bookingRepository,
    flags,
    events,
    authUser,
    tokenFor,
  };
}
