import jwt from 'jsonwebtoken';
import request from 'supertest';
import app from '../src/app';
import prisma from '../src/lib/prisma';
import { clearDatabase } from './helpers/db';

describe('POST /api/auth/login', () => {
  beforeEach(async () => {
    await clearDatabase();
    await request(app).post('/api/auth/register').send({
      name: 'Alice Johnson',
      email: 'alice@example.com',
      password: 'Password123!',
    });
  });

  afterAll(async () => {
    await clearDatabase();
    await prisma.$disconnect();
  });

  it('returns 200 with a valid JWT and safe user object for valid credentials', async () => {
    const response = await request(app).post('/api/auth/login').send({
      email: 'ALICE@example.com',
      password: 'Password123!',
    });

    expect(response.status).toBe(200);
    expect(typeof response.body.token).toBe('string');
    expect(response.body.user).toMatchObject({
      name: 'Alice Johnson',
      email: 'alice@example.com',
      role: 'USER',
    });
    expect(response.body.user.passwordHash).toBeUndefined();

    const secret = process.env.JWT_SECRET;
    expect(secret).toBeDefined();
    const decoded = jwt.verify(response.body.token, secret!) as jwt.JwtPayload;
    expect(decoded.userId).toBe(response.body.user.id);
    expect(decoded.role).toBe('USER');
  });

  it('returns 401 with generic error when password is incorrect', async () => {
    const response = await request(app).post('/api/auth/login').send({
      email: 'alice@example.com',
      password: 'WrongPassword!',
    });

    expect(response.status).toBe(401);
    expect(response.body).toEqual({
      error: 'Invalid email or password',
    });
  });

  it('returns 401 with the same generic error when email does not exist', async () => {
    const response = await request(app).post('/api/auth/login').send({
      email: 'nobody@example.com',
      password: 'Password123!',
    });

    expect(response.status).toBe(401);
    expect(response.body).toEqual({
      error: 'Invalid email or password',
    });
  });

  it('returns 400 when email or password is missing or invalid', async () => {
    const invalidPayloads = [
      { email: 'not-an-email', password: 'Password123!' },
      { email: 'alice@example.com', password: '' },
      {},
    ];

    for (const payload of invalidPayloads) {
      const response = await request(app).post('/api/auth/login').send(payload);
      expect(response.status).toBe(400);
      expect(response.body).toEqual({
        error: expect.any(String),
      });
    }
  });
});
