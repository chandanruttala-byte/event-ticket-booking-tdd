import request from 'supertest';
import app from '../../src/app';
import { seedAdmin } from '../../src/lib/seedAdmin';

export async function createUserAndGetToken(overrides?: {
  name?: string;
  email?: string;
  password?: string;
}): Promise<{ token: string; userId: string }> {
  const email = overrides?.email ?? `user-${Date.now()}-${Math.random()}@example.com`;
  const password = overrides?.password ?? 'Password123!';
  const name = overrides?.name ?? 'Test User';

  await request(app).post('/api/auth/register').send({ name, email, password });

  const loginRes = await request(app).post('/api/auth/login').send({ email, password });
  return {
    token: loginRes.body.token as string,
    userId: loginRes.body.user.id as string,
  };
}

export async function createAdminAndGetToken(overrides?: {
  name?: string;
  email?: string;
  password?: string;
}): Promise<{ token: string; userId: string }> {
  const email = overrides?.email ?? 'admin@example.com';
  const password = overrides?.password ?? 'AdminPassword123!';
  const name = overrides?.name ?? 'Admin User';

  await seedAdmin({ name, email, password });

  const loginRes = await request(app).post('/api/auth/login').send({ email, password });
  return {
    token: loginRes.body.token as string,
    userId: loginRes.body.user.id as string,
  };
}
