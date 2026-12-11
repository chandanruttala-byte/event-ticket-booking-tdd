import { PrismaClient } from '@prisma/client';

// Reuse a single PrismaClient instance across the application to avoid exhausting DB connections
const prisma = new PrismaClient();

export default prisma;
