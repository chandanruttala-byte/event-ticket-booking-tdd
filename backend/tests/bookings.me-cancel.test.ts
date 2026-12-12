import request from 'supertest';
import app from '../src/app';
import prisma from '../src/lib/prisma';
import { createUserAndGetToken } from './helpers/auth';
import { clearDatabase } from './helpers/db';

const daysFromNow = (days: number) =>
  new Date(Date.now() + days * 24 * 60 * 60 * 1000);

describe('Bookings API: GET /api/bookings/me & POST /api/bookings/:id/cancel', () => {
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
        eventCode: overrides?.eventCode ?? 'EVT-01',
        name: 'Indie Concert',
        venue: 'City Arena',
        category: 'CONCERT',
        dateTime: overrides?.dateTime ?? daysFromNow(5),
        ticketPrice: overrides?.ticketPrice ?? 40,
        seatsAvailable: overrides?.seatsAvailable ?? 20,
      },
    });
  }

  describe('GET /api/bookings/me', () => {
    it('returns 401 when unauthenticated', async () => {
      const res = await request(app).get('/api/bookings/me');
      expect(res.status).toBe(401);
      expect(res.body).toEqual({ error: expect.any(String) });
    });

    it('returns only the authenticated user bookings with embedded event details', async () => {
      const event = await seedEvent();
      const user1 = await createUserAndGetToken({ email: 'u1@example.com' });
      const user2 = await createUserAndGetToken({ email: 'u2@example.com' });

      await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${user1.token}`)
        .send({ tickets: 2 });

      await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${user2.token}`)
        .send({ tickets: 4 });

      const res = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${user1.token}`);

      expect(res.status).toBe(200);
      expect(res.body.bookings).toHaveLength(1);
      expect(res.body.bookings[0]).toMatchObject({
        userId: user1.userId,
        eventId: event.id,
        tickets: 2,
        totalPrice: 80,
        status: 'CONFIRMED',
        event: {
          id: event.id,
          eventCode: 'EVT-01',
          name: 'Indie Concert',
          venue: 'City Arena',
          category: 'CONCERT',
        },
      });
    });
  });

  describe('POST /api/bookings/:id/cancel', () => {
    it('returns 401 when unauthenticated and 404 when booking does not exist', async () => {
      const { token } = await createUserAndGetToken();

      const unauthRes = await request(app).post(
        '/api/bookings/00000000-0000-0000-0000-000000000000/cancel'
      );
      expect(unauthRes.status).toBe(401);

      const notFoundRes = await request(app)
        .post('/api/bookings/00000000-0000-0000-0000-000000000000/cancel')
        .set('Authorization', `Bearer ${token}`);
      expect(notFoundRes.status).toBe(404);
      expect(notFoundRes.body).toEqual({ error: expect.any(String) });
    });

    it('returns 403 when a different user tries to cancel someone else booking', async () => {
      const event = await seedEvent({ seatsAvailable: 10 });
      const owner = await createUserAndGetToken({ email: 'owner@example.com' });
      const other = await createUserAndGetToken({ email: 'other@example.com' });

      const bookRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ tickets: 3 });

      const cancelRes = await request(app)
        .post(`/api/bookings/${bookRes.body.booking.id}/cancel`)
        .set('Authorization', `Bearer ${other.token}`);

      expect(cancelRes.status).toBe(403);
      expect(cancelRes.body).toEqual({ error: expect.any(String) });

      const eventAfter = await prisma.event.findUnique({ where: { id: event.id } });
      expect(eventAfter?.seatsAvailable).toBe(7);
    });

    it('cancels a confirmed booking before the event starts and returns tickets to seatsAvailable', async () => {
      const event = await seedEvent({ seatsAvailable: 10 });
      const { token } = await createUserAndGetToken();

      const bookRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${token}`)
        .send({ tickets: 3 });

      const cancelRes = await request(app)
        .post(`/api/bookings/${bookRes.body.booking.id}/cancel`)
        .set('Authorization', `Bearer ${token}`);

      expect(cancelRes.status).toBe(200);
      expect(cancelRes.body.booking).toMatchObject({
        id: bookRes.body.booking.id,
        status: 'CANCELLED',
        tickets: 3,
      });

      const eventAfter = await prisma.event.findUnique({ where: { id: event.id } });
      expect(eventAfter?.seatsAvailable).toBe(10);
    });

    it('rejects cancelling a booking after the event has started', async () => {
      const event = await seedEvent({ dateTime: daysFromNow(-1), seatsAvailable: 10 });
      const { token, userId } = await createUserAndGetToken();

      const booking = await prisma.booking.create({
        data: {
          userId,
          eventId: event.id,
          tickets: 2,
          totalPrice: 80,
          status: 'CONFIRMED',
        },
      });

      const cancelRes = await request(app)
        .post(`/api/bookings/${booking.id}/cancel`)
        .set('Authorization', `Bearer ${token}`);

      expect(cancelRes.status).toBe(400);
      expect(cancelRes.body).toEqual({ error: expect.any(String) });

      const eventAfter = await prisma.event.findUnique({ where: { id: event.id } });
      expect(eventAfter?.seatsAvailable).toBe(10);
    });

    it('rejects cancelling the same booking twice and stays atomic under concurrent cancel calls', async () => {
      const event = await seedEvent({ seatsAvailable: 10 });
      const { token } = await createUserAndGetToken();

      const bookRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${token}`)
        .send({ tickets: 4 });

      const bookingId = bookRes.body.booking.id;

      // Concurrent double-cancel: only one may succeed and seats must only be restored once
      const [c1, c2] = await Promise.all([
        request(app)
          .post(`/api/bookings/${bookingId}/cancel`)
          .set('Authorization', `Bearer ${token}`),
        request(app)
          .post(`/api/bookings/${bookingId}/cancel`)
          .set('Authorization', `Bearer ${token}`),
      ]);

      expect([c1.status, c2.status].sort()).toEqual([200, 409]);

      const eventAfter = await prisma.event.findUnique({ where: { id: event.id } });
      expect(eventAfter?.seatsAvailable).toBe(10);
    });
  });
});
