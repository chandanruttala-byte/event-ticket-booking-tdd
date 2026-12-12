import request from 'supertest';
import app from '../src/app';
import prisma from '../src/lib/prisma';
import { createAdminAndGetToken, createUserAndGetToken } from './helpers/auth';
import { clearDatabase } from './helpers/db';

const futureDate = (days: number) =>
  new Date(Date.now() + days * 24 * 60 * 60 * 1000);

describe('GET /api/bookings (Admin only)', () => {
  beforeEach(async () => {
    await clearDatabase();
  });

  afterAll(async () => {
    await clearDatabase();
    await prisma.$disconnect();
  });

  it('returns 401 when unauthenticated and 403 for non-admin USER', async () => {
    const { token: userToken } = await createUserAndGetToken();

    const unauthRes = await request(app).get('/api/bookings');
    expect(unauthRes.status).toBe(401);

    const userRes = await request(app)
      .get('/api/bookings')
      .set('Authorization', `Bearer ${userToken}`);
    expect(userRes.status).toBe(403);
  });

  it('returns all user bookings with safe user info and event details for ADMIN', async () => {
    const event = await prisma.event.create({
      data: {
        eventCode: 'CON-99',
        name: 'Gala Concert',
        venue: 'Grand Hall',
        category: 'CONCERT',
        dateTime: futureDate(5),
        ticketPrice: 500,
        seatsAvailable: 50,
      },
    });

    const user1 = await createUserAndGetToken({ name: 'Alice', email: 'alice@example.com' });
    const user2 = await createUserAndGetToken({ name: 'Bob', email: 'bob@example.com' });
    const { token: adminToken } = await createAdminAndGetToken();

    await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${user1.token}`)
      .send({ tickets: 2 });

    await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${user2.token}`)
      .send({ tickets: 1 });

    const res = await request(app)
      .get('/api/bookings')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.bookings).toHaveLength(2);

    const emails = res.body.bookings.map((b: { user: { email: string } }) => b.user.email).sort();
    expect(emails).toEqual(['alice@example.com', 'bob@example.com']);

    for (const booking of res.body.bookings) {
      expect(booking.user.passwordHash).toBeUndefined();
      expect(booking.event).toMatchObject({
        id: event.id,
        eventCode: 'CON-99',
        name: 'Gala Concert',
      });
    }
  });
});
