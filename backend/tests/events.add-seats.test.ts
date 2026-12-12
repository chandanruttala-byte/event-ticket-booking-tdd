import request from 'supertest';
import app from '../src/app';
import prisma from '../src/lib/prisma';
import { createAdminAndGetToken, createUserAndGetToken } from './helpers/auth';
import { clearDatabase } from './helpers/db';

const daysFromNow = (days: number) =>
  new Date(Date.now() + days * 24 * 60 * 60 * 1000);

describe('POST /api/events/:id/add-seats', () => {
  beforeEach(async () => {
    await clearDatabase();
  });

  afterAll(async () => {
    await clearDatabase();
    await prisma.$disconnect();
  });

  async function seedEvent(seatsAvailable = 25) {
    return prisma.event.create({
      data: {
        eventCode: 'SEAT-01',
        name: 'Arena Show',
        venue: 'Main Arena',
        category: 'CONCERT',
        dateTime: daysFromNow(10),
        ticketPrice: 60,
        seatsAvailable,
      },
    });
  }

  it('returns 401 when unauthenticated and 403 for non-admin USER', async () => {
    const event = await seedEvent();
    const { token: userToken } = await createUserAndGetToken();

    const unauthRes = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .send({ seats: 10 });
    expect(unauthRes.status).toBe(401);

    const userRes = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ seats: 10 });
    expect(userRes.status).toBe(403);
  });

  it('returns 404 when event does not exist', async () => {
    const { token } = await createAdminAndGetToken();

    const res = await request(app)
      .post('/api/events/00000000-0000-0000-0000-000000000000/add-seats')
      .set('Authorization', `Bearer ${token}`)
      .send({ seats: 10 });

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: expect.any(String) });
  });

  it('rejects 0, negatives, decimals, strings, and missing seats without changing seatsAvailable', async () => {
    const event = await seedEvent(25);
    const { token } = await createAdminAndGetToken();

    const invalidPayloads = [
      { seats: 0 },
      { seats: -5 },
      { seats: 2.5 },
      { seats: '10' },
      {},
    ];

    for (const payload of invalidPayloads) {
      const res = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${token}`)
        .send(payload);

      expect(res.status).toBe(400);
      expect(res.body).toEqual({ error: expect.any(String) });
    }

    const inDb = await prisma.event.findUnique({ where: { id: event.id } });
    expect(inDb?.seatsAvailable).toBe(25);
  });

  it('increments seatsAvailable when ADMIN submits a valid whole number >= 1', async () => {
    const event = await seedEvent(25);
    const { token } = await createAdminAndGetToken();

    const res = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set('Authorization', `Bearer ${token}`)
      .send({ seats: 50 });

    expect(res.status).toBe(200);
    expect(res.body.event).toMatchObject({
      id: event.id,
      seatsAvailable: 75,
    });

    const inDb = await prisma.event.findUnique({ where: { id: event.id } });
    expect(inDb?.seatsAvailable).toBe(75);
  });
});
