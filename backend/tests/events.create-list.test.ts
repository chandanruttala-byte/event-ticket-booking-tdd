import request from 'supertest';
import app from '../src/app';
import prisma from '../src/lib/prisma';
import { createAdminAndGetToken, createUserAndGetToken } from './helpers/auth';
import { clearDatabase } from './helpers/db';

const futureDate = (daysFromNow: number) =>
  new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000).toISOString();

const pastDate = (daysAgo: number) =>
  new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();

describe('Events API: POST /api/events & GET /api/events', () => {
  beforeEach(async () => {
    await clearDatabase();
  });

  afterAll(async () => {
    await clearDatabase();
    await prisma.$disconnect();
  });

  describe('POST /api/events', () => {
    const validEventPayload = {
      eventCode: 'CON-2026-01',
      name: 'Summer Rock Festival',
      venue: 'National Stadium',
      category: 'CONCERT',
      dateTime: futureDate(10),
      ticketPrice: 49.99,
      seatsAvailable: 200,
    };

    it('returns 401 when unauthenticated', async () => {
      const res = await request(app).post('/api/events').send(validEventPayload);
      expect(res.status).toBe(401);
      expect(res.body).toEqual({ error: expect.any(String) });
    });

    it('returns 403 when authenticated as a non-admin USER', async () => {
      const { token } = await createUserAndGetToken();

      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${token}`)
        .send(validEventPayload);

      expect(res.status).toBe(403);
      expect(res.body).toEqual({ error: expect.any(String) });
    });

    it('creates an event when authenticated as ADMIN and returns 201', async () => {
      const { token } = await createAdminAndGetToken();

      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${token}`)
        .send(validEventPayload);

      expect(res.status).toBe(201);
      expect(res.body.event).toMatchObject({
        eventCode: 'CON-2026-01',
        name: 'Summer Rock Festival',
        venue: 'National Stadium',
        category: 'CONCERT',
        ticketPrice: 49.99,
        seatsAvailable: 200,
      });
      expect(res.body.event.id).toBeDefined();
      expect(res.body.event.createdAt).toBeDefined();
    });

    it('returns 409 when creating an event with a duplicate eventCode (case-insensitive)', async () => {
      const { token } = await createAdminAndGetToken();

      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${token}`)
        .send(validEventPayload);

      const duplicateRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${token}`)
        .send({ ...validEventPayload, eventCode: 'con-2026-01', name: 'Another Event' });

      expect(duplicateRes.status).toBe(409);
      expect(duplicateRes.body).toEqual({ error: expect.any(String) });
    });

    it('returns 400 when event payload fails validation', async () => {
      const { token } = await createAdminAndGetToken();

      const invalidPayloads = [
        { ...validEventPayload, eventCode: '' },
        { ...validEventPayload, category: 'INVALID_CATEGORY' },
        { ...validEventPayload, ticketPrice: -10 },
        { ...validEventPayload, seatsAvailable: 12.5 },
        { ...validEventPayload, seatsAvailable: -1 },
        { ...validEventPayload, dateTime: 'not-a-date' },
      ];

      for (const payload of invalidPayloads) {
        const res = await request(app)
          .post('/api/events')
          .set('Authorization', `Bearer ${token}`)
          .send(payload);

        expect(res.status).toBe(400);
        expect(res.body).toEqual({ error: expect.any(String) });
      }
    });
  });

  describe('GET /api/events', () => {
    it('returns 401 when unauthenticated', async () => {
      const res = await request(app).get('/api/events');
      expect(res.status).toBe(401);
      expect(res.body).toEqual({ error: expect.any(String) });
    });

    it('lists only upcoming events ordered by dateTime ascending', async () => {
      const { token } = await createUserAndGetToken();

      await prisma.event.createMany({
        data: [
          {
            eventCode: 'PAST-01',
            name: 'Past Show',
            venue: 'Old Hall',
            category: 'THEATRE',
            dateTime: new Date(pastDate(2)),
            ticketPrice: 25,
            seatsAvailable: 50,
          },
          {
            eventCode: 'FUT-02',
            name: 'Later Concert',
            venue: 'Arena B',
            category: 'CONCERT',
            dateTime: new Date(futureDate(15)),
            ticketPrice: 80,
            seatsAvailable: 100,
          },
          {
            eventCode: 'FUT-01',
            name: 'Sooner Conference',
            venue: 'Hall A',
            category: 'CONFERENCE',
            dateTime: new Date(futureDate(3)),
            ticketPrice: 120,
            seatsAvailable: 150,
          },
        ],
      });

      const res = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.events).toHaveLength(2);
      expect(res.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'FUT-01',
        'FUT-02',
      ]);
      expect(res.body.events[0].ticketPrice).toBe(120);
    });
  });
});
