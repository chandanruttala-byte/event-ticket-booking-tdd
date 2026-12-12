import request from 'supertest';
import app from '../src/app';
import prisma from '../src/lib/prisma';
import { createAdminAndGetToken, createUserAndGetToken } from './helpers/auth';
import { clearDatabase } from './helpers/db';

const futureDate = (days: number) =>
  new Date(Date.now() + days * 24 * 60 * 60 * 1000);

const pastDate = (days: number) =>
  new Date(Date.now() - days * 24 * 60 * 60 * 1000);

describe('POST /api/events/:id/book', () => {
  beforeEach(async () => {
    await clearDatabase();
  });

  afterAll(async () => {
    await clearDatabase();
    await prisma.$disconnect();
  });

  async function seedEvent(overrides?: Partial<{
    eventCode: string;
    dateTime: Date;
    ticketPrice: number;
    seatsAvailable: number;
  }>) {
    return prisma.event.create({
      data: {
        eventCode: overrides?.eventCode ?? 'BOOK-01',
        name: 'Tech Conference 2026',
        venue: 'Convention Center',
        category: 'CONFERENCE',
        dateTime: overrides?.dateTime ?? futureDate(7),
        ticketPrice: overrides?.ticketPrice ?? 50,
        seatsAvailable: overrides?.seatsAvailable ?? 10,
      },
    });
  }

  it('returns 401 when unauthenticated', async () => {
    const event = await seedEvent();
    const res = await request(app)
      .post(`/api/events/${event.id}/book`)
      .send({ tickets: 2 });

    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: expect.any(String) });
  });

  it('returns 404 when event does not exist', async () => {
    const { token } = await createUserAndGetToken();
    const res = await request(app)
      .post('/api/events/00000000-0000-0000-0000-000000000000/book')
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 2 });

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: expect.any(String) });
  });

  it('creates a CONFIRMED booking, decrements seatsAvailable, and preserves totalPrice if event price changes later', async () => {
    const event = await seedEvent({ ticketPrice: 50, seatsAvailable: 10 });
    const { token: userToken, userId } = await createUserAndGetToken();
    const { token: adminToken } = await createAdminAndGetToken();

    const res = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 3 });

    expect(res.status).toBe(201);
    expect(res.body.booking).toMatchObject({
      userId,
      eventId: event.id,
      tickets: 3,
      totalPrice: 150,
      status: 'CONFIRMED',
    });
    expect(res.body.booking.id).toBeDefined();
    expect(res.body.booking.bookedAt).toBeDefined();

    const updatedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(updatedEvent?.seatsAvailable).toBe(7);

    // Later price change must NOT mutate the historical booking's totalPrice
    await request(app)
      .put(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ticketPrice: 120 });

    const bookingInDb = await prisma.booking.findUnique({
      where: { id: res.body.booking.id },
    });
    expect(Number(bookingInDb?.totalPrice)).toBe(150);
  });

  it('rejects 0, negatives, decimals, strings, and missing ticket counts without changing seatsAvailable', async () => {
    const event = await seedEvent({ seatsAvailable: 10 });
    const { token } = await createUserAndGetToken();

    const invalidPayloads = [
      { tickets: 0 },
      { tickets: -2 },
      { tickets: 1.5 },
      { tickets: '2' },
      {},
    ];

    for (const payload of invalidPayloads) {
      const res = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${token}`)
        .send(payload);

      expect(res.status).toBe(400);
      expect(res.body).toEqual({ error: expect.any(String) });
    }

    const eventAfter = await prisma.event.findUnique({ where: { id: event.id } });
    expect(eventAfter?.seatsAvailable).toBe(10);
  });

  it('rejects booking when requested tickets exceed seatsAvailable without changing seatsAvailable', async () => {
    const event = await seedEvent({ seatsAvailable: 4 });
    const { token } = await createUserAndGetToken();

    const res = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 5 });

    expect(res.status).toBe(409);
    expect(res.body).toEqual({ error: expect.any(String) });

    const eventAfter = await prisma.event.findUnique({ where: { id: event.id } });
    expect(eventAfter?.seatsAvailable).toBe(4);
  });

  it('rejects booking an event whose dateTime has already passed', async () => {
    const pastEvent = await seedEvent({ dateTime: pastDate(1), seatsAvailable: 10 });
    const { token } = await createUserAndGetToken();

    const res = await request(app)
      .post(`/api/events/${pastEvent.id}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 2 });

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: expect.any(String) });

    const eventAfter = await prisma.event.findUnique({ where: { id: pastEvent.id } });
    expect(eventAfter?.seatsAvailable).toBe(10);
  });

  it('prevents overselling when two concurrent requests compete for limited seats', async () => {
    const event = await seedEvent({ seatsAvailable: 5 });
    const user1 = await createUserAndGetToken({ email: 'u1@example.com' });
    const user2 = await createUserAndGetToken({ email: 'u2@example.com' });

    const [res1, res2] = await Promise.all([
      request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${user1.token}`)
        .send({ tickets: 3 }),
      request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${user2.token}`)
        .send({ tickets: 3 }),
    ]);

    const statuses = [res1.status, res2.status].sort();
    expect(statuses).toEqual([201, 409]);

    const eventAfter = await prisma.event.findUnique({ where: { id: event.id } });
    expect(eventAfter?.seatsAvailable).toBe(2);

    const bookings = await prisma.booking.findMany({ where: { eventId: event.id } });
    expect(bookings).toHaveLength(1);
  });
});
