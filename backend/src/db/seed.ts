import bcrypt from 'bcryptjs';
import { Pool } from 'pg';
import { loadConfig } from '../config/env';
import { Role } from '../domain/types';
import { applySchema, createPool } from './pool';

/** Demo accounts for local development only. All share the password below. */
export const DEMO_PASSWORD = 'Password123!';

const DEMO_USERS: { email: string; name: string; role: Role }[] = [
  { email: 'admin@cutslot.test', name: 'Adam Admin', role: 'ADMIN' },
  { email: 'karim@cutslot.test', name: 'Karim (barber)', role: 'STAFF' },
  { email: 'youssef@cutslot.test', name: 'Youssef (barber)', role: 'STAFF' },
  { email: 'omar@cutslot.test', name: 'Omar Customer', role: 'CUSTOMER' },
  { email: 'sara@cutslot.test', name: 'Sara Customer', role: 'CUSTOMER' },
];

const DEMO_SERVICES = [
  { name: 'Haircut', durationMinutes: 30, basePrice: 25, active: true },
  { name: 'Beard trim', durationMinutes: 20, basePrice: 15, active: true },
  { name: 'Haircut + beard', durationMinutes: 45, basePrice: 35, active: true },
  { name: 'Kids haircut (paused)', durationMinutes: 20, basePrice: 12, active: false },
];

const DAYS_AHEAD = 5;
const OPENING_HOURS = [10, 11, 12, 14, 15, 16];

/** Every opening hour of the next few days, as Date objects (declarative: flatMap + map). */
function upcomingSlotTimes(now: Date): Date[] {
  const days = Array.from({ length: DAYS_AHEAD }, (_, index) => index + 1);
  return days.flatMap((dayOffset) =>
    OPENING_HOURS.map((hour) => {
      const time = new Date(now);
      time.setDate(time.getDate() + dayOffset);
      time.setHours(hour, 0, 0, 0);
      return time;
    }),
  );
}

export async function seed(pool: Pool): Promise<void> {
  await pool.query('TRUNCATE bookings, availability_slots, services, users RESTART IDENTITY CASCADE');

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const userIds: Record<string, number> = {};
  for (const user of DEMO_USERS) {
    const result = await pool.query(
      'INSERT INTO users (email, name, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING id',
      [user.email, user.name, passwordHash, user.role],
    );
    userIds[user.email] = result.rows[0].id;
  }

  const serviceIds: number[] = [];
  for (const service of DEMO_SERVICES) {
    const result = await pool.query(
      'INSERT INTO services (name, duration_minutes, base_price, active) VALUES ($1, $2, $3, $4) RETURNING id',
      [service.name, service.durationMinutes, service.basePrice, service.active],
    );
    serviceIds.push(result.rows[0].id);
  }

  const barberIds = [userIds['karim@cutslot.test'], userIds['youssef@cutslot.test']];
  const times = upcomingSlotTimes(new Date());
  for (const [timeIndex, startsAt] of times.entries()) {
    for (const [barberIndex, staffId] of barberIds.entries()) {
      // Each barber offers one service per hour; rotating the service spreads slots over all services.
      const serviceId = serviceIds[(timeIndex + barberIndex * 2) % serviceIds.length];
      await pool.query(
        'INSERT INTO availability_slots (service_id, starts_at, assigned_staff_id) VALUES ($1, $2, $3)',
        [serviceId, startsAt, staffId],
      );
    }
  }
  // Historical confirmed visit for the demo and browser completion test. This is fixture data,
  // not a public API bypass: customers still cannot create bookings in the past.
  const past = new Date(Date.now()-24*3600000);
  const historical = await pool.query('INSERT INTO availability_slots(service_id,starts_at,assigned_staff_id) VALUES($1,$2,$3) RETURNING id',[serviceIds[0],past,barberIds[0]]);
  await pool.query("INSERT INTO bookings(user_id,service_id,slot_id,starts_at,status,price,created_at) VALUES($1,$2,$3,$4,'CONFIRMED',25,$5)",[userIds['sara@cutslot.test'],serviceIds[0],historical.rows[0].id,past,new Date(past.getTime()-24*3600000)]);

}

async function main(): Promise<void> {
  const pool = createPool(loadConfig().databaseUrl);
  try {
    await applySchema(pool);
    await seed(pool);
    console.log(`Seeded demo data. Every demo account uses the password: ${DEMO_PASSWORD}`);
    DEMO_USERS.forEach((user) => console.log(`  ${user.role.padEnd(8)} ${user.email}`));
  } finally {
    await pool.end();
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error('Seeding failed:', error);
    process.exit(1);
  });
}
