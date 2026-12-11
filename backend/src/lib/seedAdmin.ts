import bcrypt from 'bcrypt';
import { User } from '@prisma/client';
import prisma from './prisma';

const BCRYPT_SALT_ROUNDS = 10;

export interface SeedAdminInput {
  name: string;
  email: string;
  password: string;
}

export async function seedAdmin(input: SeedAdminInput): Promise<User> {
  const normalizedEmail = input.email.trim().toLowerCase();
  const passwordHash = await bcrypt.hash(input.password, BCRYPT_SALT_ROUNDS);

  // Upsert makes seeding idempotent so repeated runs do not fail on unique email
  return prisma.user.upsert({
    where: { email: normalizedEmail },
    update: {},
    create: {
      name: input.name.trim(),
      email: normalizedEmail,
      passwordHash,
      role: 'ADMIN',
    },
  });
}

export async function seedAdminFromEnv(): Promise<User> {
  const name = process.env.ADMIN_NAME || 'Admin User';
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;

  if (!email || !password) {
    throw new Error('ADMIN_EMAIL and ADMIN_PASSWORD must be configured to seed an admin');
  }

  return seedAdmin({ name, email, password });
}
