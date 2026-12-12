import request from 'supertest';
import app from '../src/app';
import prisma from '../src/lib/prisma';
import { createUserAndGetToken } from './helpers/auth';
import { clearDatabase } from './helpers/db';

const daysFromNow = (days: number) =>
  new Date(Date.now() + days * 24 * 60 * 60 * 1000);

describe('GET /api/events/search', () => {
  beforeEach(async () => {
    await clearDatabase();

    await prisma.event.createMany({
      data: [
        {
          eventCode: 'CON-01',
          name: 'Rock Night Live',
          venue: 'Grand Arena',
          category: 'CONCERT',
          dateTime: daysFromNow(5),
          ticketPrice: 75,
          seatsAvailable: 100,
        },
        {
          eventCode: 'CON-02',
          name: 'Jazz Evening',
          venue: 'City Hall',
          category: 'CONCERT',
          dateTime: daysFromNow(15),
          ticketPrice: 120,
          seatsAvailable: 50,
        },
        {
          eventCode: 'CONF-01',
          name: 'TypeScript Summit',
          venue: 'Grand Arena',
          category: 'CONFERENCE',
          dateTime: daysFromNow(10),
          ticketPrice: 200,
          seatsAvailable: 300,
        },
        {
          eventCode: 'SPT-01',
          name: 'Championship Finals',
          venue: 'National Stadium',
          category: 'SPORTS',
          dateTime: daysFromNow(20),
          ticketPrice: 40,
          seatsAvailable: 500,
        },
        {
          eventCode: 'PAST-01',
          name: 'Past Rock Show',
          venue: 'Grand Arena',
          category: 'CONCERT',
          dateTime: daysFromNow(-3),
          ticketPrice: 60,
          seatsAvailable: 10,
        },
      ],
    });
  });

  afterAll(async () => {
    await clearDatabase();
    await prisma.$disconnect();
  });

  it('returns 401 when unauthenticated', async () => {
    const res = await request(app).get('/api/events/search?name=Rock');
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: expect.any(String) });
  });

  it('filters by name and venue case-insensitively (partial match)', async () => {
    const { token } = await createUserAndGetToken();

    const byName = await request(app)
      .get('/api/events/search?name=rock')
      .set('Authorization', `Bearer ${token}`);

    expect(byName.status).toBe(200);
    expect(byName.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual(['CON-01']);

    const byVenue = await request(app)
      .get('/api/events/search?venue=grand')
      .set('Authorization', `Bearer ${token}`);

    expect(byVenue.status).toBe(200);
    expect(byVenue.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'CON-01',
      'CONF-01',
    ]);
  });

  it('filters by category, price range, date range, and combines multiple filters', async () => {
    const { token } = await createUserAndGetToken();

    const combined = await request(app)
      .get('/api/events/search')
      .query({
        venue: 'grand',
        category: 'CONCERT',
        minPrice: '50',
        maxPrice: '100',
        dateFrom: daysFromNow(2).toISOString(),
        dateTo: daysFromNow(8).toISOString(),
      })
      .set('Authorization', `Bearer ${token}`);

    expect(combined.status).toBe(200);
    expect(combined.body.events).toHaveLength(1);
    expect(combined.body.events[0].eventCode).toBe('CON-01');
  });

  it('returns all upcoming events when no query params are provided', async () => {
    const { token } = await createUserAndGetToken();

    const res = await request(app)
      .get('/api/events/search')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'CON-01',
      'CONF-01',
      'CON-02',
      'SPT-01',
    ]);
  });

  it('returns 400 on invalid search query parameters', async () => {
    const { token } = await createUserAndGetToken();

    const invalidQueries = [
      'category=UNKNOWN',
      'minPrice=abc',
      'minPrice=-10',
      'minPrice=100&maxPrice=50',
      'dateFrom=not-a-date',
      `dateFrom=${daysFromNow(10).toISOString()}&dateTo=${daysFromNow(2).toISOString()}`,
    ];

    for (const qs of invalidQueries) {
      const res = await request(app)
        .get(`/api/events/search?${qs}`)
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(400);
      expect(res.body).toEqual({ error: expect.any(String) });
    }
  });
});
