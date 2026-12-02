import request from 'supertest';
import { createTestWorld, TEST_PASSWORD } from '../support/testWorld';

describe('Happy path over HTTP - log in, find a slot, book it, barber confirms', () => {
  it('completes the main customer journey', async () => {
    const world = createTestWorld();

    // 1. Customer logs in
    const login = await request(world.app)
      .post('/auth/login')
      .send({ email: world.users.omar.email, password: TEST_PASSWORD });
    const customer = { Authorization: `Bearer ${login.body.token}` };

    // 2. Customer browses active services (the paused one is hidden)
    const services = await request(world.app).get('/services').set(customer);
    expect(services.body.services.map((service: { name: string }) => service.name)).toEqual(['Haircut']);

    // 3. Customer sees only free, future slots (FR1)
    const slots = await request(world.app).get(`/services/${world.services.haircut.id}/slots`).set(customer);
    expect(slots.status).toBe(200);
    expect(slots.body.slots.map((slot: { id: number }) => slot.id)).toEqual([
      world.slots.futureSlot.id,
      world.slots.secondFutureSlot.id,
    ]);

    // 4. Customer books the first slot (FR2)
    const created = await request(world.app)
      .post('/bookings')
      .set(customer)
      .send({ serviceId: world.services.haircut.id, slotId: world.slots.futureSlot.id });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ status: 'PENDING', price: 25, slotId: world.slots.futureSlot.id });

    // 5. The booked slot is no longer offered
    const slotsAfter = await request(world.app).get(`/services/${world.services.haircut.id}/slots`).set(customer);
    expect(slotsAfter.body.slots.map((slot: { id: number }) => slot.id)).toEqual([world.slots.secondFutureSlot.id]);

    // 6. The assigned barber sees it on their schedule and confirms it (FR3)
    const barber = { Authorization: `Bearer ${world.tokenFor(world.users.karim)}` };
    const schedule = await request(world.app).get('/bookings').set(barber);
    expect(schedule.body.bookings).toHaveLength(1);

    const confirmed = await request(world.app).patch(`/bookings/${created.body.id}/confirm`).set(barber);
    expect(confirmed.status).toBe(200);
    expect(confirmed.body.status).toBe('CONFIRMED');

    // 7. The customer sees the new status
    const mine = await request(world.app).get(`/bookings/${created.body.id}`).set(customer);
    expect(mine.body.status).toBe('CONFIRMED');
  });

  it('returns 409 when the slot was taken in the meantime', async () => {
    const world = createTestWorld();
    const body = { serviceId: world.services.haircut.id, slotId: world.slots.futureSlot.id };
    await request(world.app).post('/bookings').set('Authorization', `Bearer ${world.tokenFor(world.users.omar)}`).send(body);

    const second = await request(world.app)
      .post('/bookings')
      .set('Authorization', `Bearer ${world.tokenFor(world.users.sara)}`)
      .send(body);

    expect(second.status).toBe(409);
    expect(second.body).toEqual({
      status: 'error',
      error: 'CONFLICT',
      message: 'The selected slot is no longer available.',
    });
  });

  it('returns 400 for an invalid booking body', async () => {
    const world = createTestWorld();

    const response = await request(world.app)
      .post('/bookings')
      .set('Authorization', `Bearer ${world.tokenFor(world.users.omar)}`)
      .send({ serviceId: 'haircut' });

    expect(response.status).toBe(400);
  });

  it('returns 404 for the slots of an inactive service', async () => {
    const world = createTestWorld();

    const response = await request(world.app)
      .get(`/services/${world.services.paused.id}/slots`)
      .set('Authorization', `Bearer ${world.tokenFor(world.users.omar)}`);

    expect(response.status).toBe(404);
  });
});
