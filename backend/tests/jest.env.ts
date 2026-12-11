import path from 'path';
import dotenv from 'dotenv';

// Load test-specific environment variables before Prisma or app modules initialize
dotenv.config({ path: path.resolve(__dirname, '../.env.test') });
