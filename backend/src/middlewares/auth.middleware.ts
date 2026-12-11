import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { getJwtConfig } from '../config/env';
import { ForbiddenError, UnauthorizedError } from '../errors/AppError';
import prisma from '../lib/prisma';

interface TokenPayload {
  userId?: unknown;
  role?: unknown;
}

export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next(new UnauthorizedError('Authorization token is required'));
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    next(new UnauthorizedError('Authorization token is required'));
    return;
  }

  try {
    const { secret } = getJwtConfig();
    const decoded = jwt.verify(token, secret) as TokenPayload;

    if (typeof decoded.userId !== 'string') {
      next(new UnauthorizedError('Invalid token payload'));
      return;
    }

    // Verify user still exists and use current role from DB
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: { id: true, role: true },
    });

    if (!user) {
      next(new UnauthorizedError('User no longer exists'));
      return;
    }

    req.user = { userId: user.id, role: user.role };
    next();
  } catch {
    next(new UnauthorizedError('Invalid or expired token'));
  }
}

export function requireAdmin(req: Request, _res: Response, next: NextFunction): void {
  if (!req.user) {
    next(new UnauthorizedError('Authentication required'));
    return;
  }

  if (req.user.role !== 'ADMIN') {
    next(new ForbiddenError('Admin access required'));
    return;
  }

  next();
}
