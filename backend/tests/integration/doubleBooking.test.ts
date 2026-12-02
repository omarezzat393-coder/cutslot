import 'dotenv/config';
import { Pool } from 'pg';
import { applySchema, createPool } from '../../src/db/pool';
import { SlotAlreadyBookedError } from '../../src/domain/errors';
import { NewBooking } from '../../src/domain/types';
import { PgBookingRepository } from '../../src/repositories/pg/pgBookingRepository';
import { PgSlotRepository } from '../../src/repositories/pg/pgSlotRepository';

/**
 * NFR3 - integration test against a real PostgreSQL database.
 * Needs TEST_DATABASE_URL (see .env.example). The test database is wiped on every run.
 */
describe('PgBookingRepository against PostgreSQL', () => {
  let pool: Pool;
  let bookings: PgBookingRepository;
  let slots: PgSlotRepository;
  let newBooking: (userId: number) => NewBooking;
  let customerIds: number[];
  let serviceId: number;

  beforeAll(async () => {
    const url = process.env.TEST_DATABASE_URL;
    if (!url) throw new Error('Set TEST_DATABASE_URL to run the integration tests.');
    pool = createPool(url);
    await applySchema(pool);
    bookings = new PgBookingRepository(pool);
    slots = new PgSlotRepository(pool);
  });

  beforeEach(async () => {
    await pool.query('TRUNCATE bookings, availability_slots, services, users RESTART IDENTITY CASCADE');

    const insertUser = async (email: string, role: string) =>
      (
        await pool.query(
          "INSERT INTO users (email, name, password_hash, role) VALUES ($1, $1, 'not-a-real-hash', $2) RETURNING id",
          [email, role],
        )
      ).rows[0].id as number;

    const barberId = await insertUser('barber@test.local', 'STAFF');
    customerIds = [];
    for (let index = 0; index < 10; index++) {
      customerIds.push(await insertUser(`customer${index}@test.local`, 'CUSTOMER'));
    }

    serviceId = (
      await pool.query("INSERT INTO services (name, duration_minutes, base_price) VALUES ('Haircut', 30, 25) RETURNING id")
    ).rows[0].id;

    const startsAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const slotId = (
      await pool.query(
        'INSERT INTO availability_slots (service_id, starts_at, assigned_staff_id) VALUES ($1, $2, $3) RETURNING id',
        [serviceId, startsAt, barberId],
      )
    ).rows[0].id as number;

    newBooking = (userId) => ({ userId, serviceId, slotId, startsAt, status: 'PENDING', price: 25 });
  });

  afterAll(async () => {
    await pool.end();
  });

  it('lets exactly one of ten simultaneous requests book the same slot', async () => {
    const attempts = await Promise.allSettled(customerIds.map((userId) => bookings.create(newBooking(userId))));

    const succeeded = attempts.filter((attempt) => attempt.status === 'fulfilled');
    const rejected = attempts.filter((attempt) => attempt.status === 'rejected') as PromiseRejectedResult[];

    expect(succeeded).toHaveLength(1);
    expect(rejected).toHaveLength(9);
    rejected.forEach((attempt) => expect(attempt.reason).toBeInstanceOf(SlotAlreadyBookedError));

    const stored = await pool.query('SELECT count(*)::int AS count FROM bookings');
    expect(stored.rows[0].count).toBe(1);
  });

  it('releases the slot when the booking is cancelled, so it can be booked again', async () => {
    const first = await bookings.create(newBooking(customerIds[0]));
    expect(await slots.findFreeByService(serviceId, new Date())).toHaveLength(0);

    await bookings.updateStatus(first.id, 'PENDING', 'CANCELLED');
    expect(await slots.findFreeByService(serviceId, new Date())).toHaveLength(1);

    const second = await bookings.create(newBooking(customerIds[1]));
    expect(second.status).toBe('PENDING');
    expect(second.price).toBe(25);
  });

  it('does not change the status if it is no longer the expected one', async () => {
    const booking = await bookings.create(newBooking(customerIds[0]));
    await bookings.updateStatus(booking.id, 'PENDING', 'CANCELLED');

    const result = await bookings.updateStatus(booking.id, 'PENDING', 'CONFIRMED');

    expect(result).toBeNull();
    expect((await bookings.findById(booking.id))?.status).toBe('CANCELLED');
  });
});
