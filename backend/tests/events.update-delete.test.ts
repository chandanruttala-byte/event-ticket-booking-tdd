import request from 'supertest';
import app from '../src/app';
import prisma from '../src/lib/prisma';
import { createAdminAndGetToken, createUserAndGetToken } from './helpers/auth';
import { clearDatabase } from './helpers/db';

const futureDate = (days: number) =>
  new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

describe('Events API: PUT /api/events/:id & DELETE /api/events/:id', () => {
  beforeEach(async () => {
    await clearDatabase();
  });

  afterAll(async () => {
    await clearDatabase();
    await prisma.$disconnect();
  });

  async function seedTwoEvents() {
    const eventA = await prisma.event.create({
      data: {
        eventCode: 'EVT-A',
        name: 'Event Alpha',
        venue: 'Hall A',
        category: 'CONCERT',
        dateTime: new Date(futureDate(5)),
        ticketPrice: 50,
        seatsAvailable: 100,
      },
    });

    const eventB = await prisma.event.create({
      data: {
        eventCode: 'EVT-B',
        name: 'Event Beta',
        venue: 'Hall B',
        category: 'CONFERENCE',
        dateTime: new Date(futureDate(10)),
        ticketPrice: 100,
        seatsAvailable: 200,
      },
    });

    return { eventA, eventB };
  }

  describe('PUT /api/events/:id', () => {
    it('returns 401 when unauthenticated and 403 for non-admin USER', async () => {
      const { eventA } = await seedTwoEvents();
      const { token: userToken } = await createUserAndGetToken();

      const unauthRes = await request(app)
        .put(`/api/events/${eventA.id}`)
        .send({ name: 'Updated Name' });
      expect(unauthRes.status).toBe(401);

      const userRes = await request(app)
        .put(`/api/events/${eventA.id}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Updated Name' });
      expect(userRes.status).toBe(403);
    });

    it('returns 404 when updating a non-existent event', async () => {
      const { token } = await createAdminAndGetToken();

      const res = await request(app)
        .put('/api/events/00000000-0000-0000-0000-000000000000')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Updated Name' });

      expect(res.status).toBe(404);
      expect(res.body).toEqual({ error: expect.any(String) });
    });

    it('updates an event and allows keeping its own eventCode', async () => {
      const { eventA } = await seedTwoEvents();
      const { token } = await createAdminAndGetToken();

      const res = await request(app)
        .put(`/api/events/${eventA.id}`)
        .set('Authorization', `Bearer ${token}`)
        .send({
          eventCode: 'evt-a',
          name: 'Event Alpha Reloaded',
          ticketPrice: 65.5,
        });

      expect(res.status).toBe(200);
      expect(res.body.event).toMatchObject({
        id: eventA.id,
        eventCode: 'evt-a',
        name: 'Event Alpha Reloaded',
        ticketPrice: 65.5,
        venue: 'Hall A',
      });
    });

    it('returns 409 when updating eventCode to another existing event code', async () => {
      const { eventA } = await seedTwoEvents();
      const { token } = await createAdminAndGetToken();

      const res = await request(app)
        .put(`/api/events/${eventA.id}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ eventCode: 'evt-b' });

      expect(res.status).toBe(409);
      expect(res.body).toEqual({ error: expect.any(String) });
    });

    it('returns 400 on invalid update payload or empty body', async () => {
      const { eventA } = await seedTwoEvents();
      const { token } = await createAdminAndGetToken();

      const invalidPayloads = [{}, { ticketPrice: -5 }, { seatsAvailable: 2.5 }];
      for (const payload of invalidPayloads) {
        const res = await request(app)
          .put(`/api/events/${eventA.id}`)
          .set('Authorization', `Bearer ${token}`)
          .send(payload);

        expect(res.status).toBe(400);
        expect(res.body).toEqual({ error: expect.any(String) });
      }
    });
  });

  describe('DELETE /api/events/:id', () => {
    it('returns 401 when unauthenticated and 403 for non-admin USER', async () => {
      const { eventA } = await seedTwoEvents();
      const { token: userToken } = await createUserAndGetToken();

      const unauthRes = await request(app).delete(`/api/events/${eventA.id}`);
      expect(unauthRes.status).toBe(401);

      const userRes = await request(app)
        .delete(`/api/events/${eventA.id}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(userRes.status).toBe(403);
    });

    it('returns 404 when deleting a non-existent event', async () => {
      const { token } = await createAdminAndGetToken();

      const res = await request(app)
        .delete('/api/events/00000000-0000-0000-0000-000000000000')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(404);
      expect(res.body).toEqual({ error: expect.any(String) });
    });

    it('deletes an event when authenticated as ADMIN', async () => {
      const { eventA } = await seedTwoEvents();
      const { token } = await createAdminAndGetToken();

      const res = await request(app)
        .delete(`/api/events/${eventA.id}`)
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ message: expect.any(String) });

      const inDb = await prisma.event.findUnique({ where: { id: eventA.id } });
      expect(inDb).toBeNull();
    });
  });
});
