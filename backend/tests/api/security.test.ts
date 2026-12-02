import request from 'supertest';
import { createTestWorld, TEST_PASSWORD } from '../support/testWorld';

describe('NFR1 - authentication and authorisation over HTTP', () => {
  describe('login', () => {
    it('returns a token and the role for correct credentials', async () => {
      const world = createTestWorld();

      const response = await request(world.app)
        .post('/auth/login')
        .send({ email: world.users.omar.email, password: TEST_PASSWORD });

      expect(response.status).toBe(200);
      expect(response.body.role).toBe('CUSTOMER');
      expect(typeof response.body.token).toBe('string');
    });

    it('returns 401 for a wrong password', async () => {
      const world = createTestWorld();

      const response = await request(world.app)
        .post('/auth/login')
        .send({ email: world.users.omar.email, password: 'wrong' });

      expect(response.status).toBe(401);
      expect(response.body).toMatchObject({ status: 'error', error: 'UNAUTHORIZED' });
    });

    it('returns 400 when a required field is missing', async () => {
      const world = createTestWorld();

      const response = await request(world.app).post('/auth/login').send({ email: world.users.omar.email });

      expect(response.status).toBe(400);
      expect(response.body.error).toBe('BAD_REQUEST');
    });

    it('never returns the password hash', async () => {
      const world = createTestWorld();

      const response = await request(world.app)
        .post('/auth/login')
        .send({ email: world.users.omar.email, password: TEST_PASSWORD });

      expect(JSON.stringify(response.body)).not.toContain(world.users.omar.passwordHash);
    });
  });

  describe('401 - not logged in', () => {
    it('rejects a request without a token', async () => {
      const world = createTestWorld();

      const response = await request(world.app).get('/bookings');

      expect(response.status).toBe(401);
      expect(response.body).toMatchObject({ status: 'error', error: 'UNAUTHORIZED' });
    });

    it('rejects a token that was tampered with', async () => {
      const world = createTestWorld();
      const forgedToken = world.tokenFor(world.users.omar).slice(0, -3) + 'abc';

      const response = await request(world.app).get('/bookings').set('Authorization', `Bearer ${forgedToken}`);

      expect(response.status).toBe(401);
    });
  });

  describe('403 - logged in but not allowed', () => {
    it('role rule: a barber cannot create a booking', async () => {
      const world = createTestWorld();

      const response = await request(world.app)
        .post('/bookings')
        .set('Authorization', `Bearer ${world.tokenFor(world.users.karim)}`)
        .send({ serviceId: world.services.haircut.id, slotId: world.slots.futureSlot.id });

      expect(response.status).toBe(403);
      expect(response.body.error).toBe('FORBIDDEN');
    });

    it('role rule: a customer cannot deactivate a service', async () => {
      const world = createTestWorld();

      const response = await request(world.app)
        .patch(`/services/${world.services.haircut.id}`)
        .set('Authorization', `Bearer ${world.tokenFor(world.users.omar)}`)
        .send({ active: false });

      expect(response.status).toBe(403);
    });

    it("ownership rule: a customer cannot view another customer's booking", async () => {
      const world = createTestWorld();
      const booking = await world.bookingService.create(world.authUser(world.users.omar), {
        serviceId: world.services.haircut.id,
        slotId: world.slots.futureSlot.id,
      });

      const response = await request(world.app)
        .get(`/bookings/${booking.id}`)
        .set('Authorization', `Bearer ${world.tokenFor(world.users.sara)}`);

      expect(response.status).toBe(403);
    });

    it("ownership rule: a customer cannot cancel another customer's booking", async () => {
      const world = createTestWorld();
      const booking = await world.bookingService.create(world.authUser(world.users.omar), {
        serviceId: world.services.haircut.id,
        slotId: world.slots.futureSlot.id,
      });

      const response = await request(world.app)
        .patch(`/bookings/${booking.id}/cancel`)
        .set('Authorization', `Bearer ${world.tokenFor(world.users.sara)}`);

      expect(response.status).toBe(403);
      expect(world.bookingRepository.bookings[0].status).toBe('PENDING');
    });
  });
});
