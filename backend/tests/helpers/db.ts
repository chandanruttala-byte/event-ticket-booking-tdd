import prisma from '../../src/lib/prisma';

// Delete in dependency order to respect foreign key constraints across test runs
export async function clearDatabase(): Promise<void> {
  await prisma.booking.deleteMany();
  await prisma.event.deleteMany();
  await prisma.user.deleteMany();
}
