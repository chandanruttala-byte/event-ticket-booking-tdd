import request from 'supertest';
import app from '../src/app';
import prisma from '../src/lib/prisma';
import { clearDatabase } from './helpers/db';

describe('POST /api/auth/register', () => {
  beforeEach(async () => {
    await clearDatabase();
  });

  afterAll(async () => {
    await clearDatabase();
    await prisma.$disconnect();
  });

  it('creates a new USER, hashes the password, and omits passwordHash from the response', async () => {
    const response = await request(app).post('/api/auth/register').send({
      name: 'Alice Johnson',
      email: 'Alice@Example.com',
      password: 'Password123!',
    });

    expect(response.status).toBe(201);
    expect(response.body.user).toMatchObject({
      name: 'Alice Johnson',
      email: 'alice@example.com',
      role: 'USER',
    });
    expect(response.body.user.id).toBeDefined();
    expect(response.body.user.createdAt).toBeDefined();
    expect(response.body.user.passwordHash).toBeUndefined();

    const savedUser = await prisma.user.findUnique({
      where: { email: 'alice@example.com' },
    });
    expect(savedUser).not.toBeNull();
    expect(savedUser?.passwordHash).not.toBe('Password123!');
  });

  it('always assigns role USER even if role ADMIN is sent in the request body', async () => {
    const response = await request(app).post('/api/auth/register').send({
      name: 'Sneaky User',
      email: 'sneaky@example.com',
      password: 'Password123!',
      role: 'ADMIN',
    });

    expect(response.status).toBe(201);
    expect(response.body.user.role).toBe('USER');
  });

  it('returns 409 when registering with an email that already exists', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Alice Johnson',
      email: 'alice@example.com',
      password: 'Password123!',
    });

    const duplicateResponse = await request(app).post('/api/auth/register').send({
      name: 'Alice Clone',
      email: 'ALICE@example.com',
      password: 'Password123!',
    });

    expect(duplicateResponse.status).toBe(409);
    expect(duplicateResponse.body).toEqual({
      error: expect.any(String),
    });
  });

  it('returns 400 with consistent error shape on invalid input', async () => {
    const invalidPayloads = [
      { name: '', email: 'alice@example.com', password: 'Password123!' },
      { name: 'Alice', email: 'not-an-email', password: 'Password123!' },
      { name: 'Alice', email: 'alice@example.com', password: '123' },
      { email: 'alice@example.com' },
    ];

    for (const payload of invalidPayloads) {
      const response = await request(app).post('/api/auth/register').send(payload);
      expect(response.status).toBe(400);
      expect(response.body).toEqual({
        error: expect.any(String),
      });
    }
  });
});
