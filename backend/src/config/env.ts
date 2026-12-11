import jwt from 'jsonwebtoken';

export interface JwtConfig {
  secret: string;
  expiresIn: jwt.SignOptions['expiresIn'];
}

export function getJwtConfig(): JwtConfig {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET environment variable is not configured');
  }

  const expiresIn = (process.env.JWT_EXPIRES_IN || '1d') as jwt.SignOptions['expiresIn'];
  return { secret, expiresIn };
}
