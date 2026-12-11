import express, { Request, Response } from 'express';
import cors from 'cors';
import prisma from './lib/prisma';

const app = express();

app.use(cors());
app.use(express.json());

// Verify the API server is alive and can execute queries against PostgreSQL
app.get('/api/health', async (_req: Request, res: Response) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({ status: 'ok', database: 'connected' });
  } catch {
    res.status(503).json({ error: 'Database connection failed' });
  }
});

export default app;
