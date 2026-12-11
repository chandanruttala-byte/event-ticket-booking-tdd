import express, { Request, Response } from 'express';
import request from 'supertest';
import prisma from '../src/lib/prisma';
import { seedAdmin } from '../src/lib/seedAdmin';
import { authenticate, requireAdmin } from '../src/middlewares/auth.middleware';
import { errorHandler } from '../src/middlewares/errorHandler';
import app from '../src/app';
import { clearDatabase } from './helpers/db';

function createMiddlewareTestApp() {
  const testApp = express();
  testApp.use(express.json());

  testApp.get('/test/protected', authenticate, (req: Request, res: Response) => {
    res.status(200).json({ user: req.user });
  });

  testApp.get('/test/admin', authenticate, requireAdmin, (req: Request, res: Response) => {
    res.status(200).json({ ok: true, user: req.user });
  });

  testApp.use(errorHandler);
  return testApp;
}

describe('Auth Middlewares & Admin Seeding', () => {
  const testApp = createMiddlewareTestApp();

  beforeEach(async () => {
    await clearDatabase();
  });

  afterAll(async () => {
    await clearDatabase();
    await prisma.$disconnect();
  });

  describe('authenticate middleware', () => {
    it('returns 401 when Authorization header is missing', async () => {
      const res = await request(testApp).get('/test/protected');
      expect(res.status).toBe(401);
      expect(res.body).toEqual({ error: expect.any(String) });
    });

    it('returns 401 when Authorization header is not Bearer format', async () => {
      const res = await request(testApp)
        .get('/test/protected')
        .set('Authorization', 'Basic abc123');
      expect(res.status).toBe(401);
      expect(res.body).toEqual({ error: expect.any(String) });
    });

    it('returns 401 when JWT token is invalid or tampered', async () => {
      const res = await request(testApp)
        .get('/test/protected')
        .set('Authorization', 'Bearer invalid.jwt.token');
      expect(res.status).toBe(401);
      expect(res.body).toEqual({ error: expect.any(String) });
    });

    it('attaches req.user and allows access with a valid Bearer JWT', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Normal User',
        email: 'user@example.com',
        password: 'Password123!',
      });

      const loginRes = await request(app).post('/api/auth/login').send({
        email: 'user@example.com',
        password: 'Password123!',
      });

      const res = await request(testApp)
        .get('/test/protected')
        .set('Authorization', `Bearer ${loginRes.body.token}`);

      expect(res.status).toBe(200);
      expect(res.body.user).toEqual({
        userId: loginRes.body.user.id,
        role: 'USER',
      });
    });
  });

  describe('requireAdmin middleware & seedAdmin', () => {
    it('returns 403 when an authenticated USER hits an admin-only route', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Normal User',
        email: 'user@example.com',
        password: 'Password123!',
      });

      const loginRes = await request(app).post('/api/auth/login').send({
        email: 'user@example.com',
        password: 'Password123!',
      });

      const res = await request(testApp)
        .get('/test/admin')
        .set('Authorization', `Bearer ${loginRes.body.token}`);

      expect(res.status).toBe(403);
      expect(res.body).toEqual({ error: expect.any(String) });
    });

    it('seeds an ADMIN user idempotently and allows ADMIN access', async () => {
      const adminInput = {
        name: 'System Admin',
        email: 'admin@example.com',
        password: 'AdminPassword123!',
      };

      const firstSeed = await seedAdmin(adminInput);
      const secondSeed = await seedAdmin(adminInput);

      expect(firstSeed.role).toBe('ADMIN');
      expect(secondSeed.id).toBe(firstSeed.id);

      const loginRes = await request(app).post('/api/auth/login').send({
        email: 'admin@example.com',
        password: 'AdminPassword123!',
      });

      expect(loginRes.status).toBe(200);
      expect(loginRes.body.user.role).toBe('ADMIN');

      const adminRes = await request(testApp)
        .get('/test/admin')
        .set('Authorization', `Bearer ${loginRes.body.token}`);

      expect(adminRes.status).toBe(200);
      expect(adminRes.body).toEqual({
        ok: true,
        user: {
          userId: loginRes.body.user.id,
          role: 'ADMIN',
        },
      });
    });
  });
});
