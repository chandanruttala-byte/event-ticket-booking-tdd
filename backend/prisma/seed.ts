import 'dotenv/config';
import prisma from '../src/lib/prisma';
import { seedAdminFromEnv } from '../src/lib/seedAdmin';

async function main(): Promise<void> {
  const admin = await seedAdminFromEnv();
  console.log(`Admin user ready: ${admin.email} (${admin.role})`);
}

main()
  .catch((error) => {
    console.error('Failed to seed admin user:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
