import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import jwt, { SignOptions } from 'jsonwebtoken';
import { env } from '../../config/env';
import { IUser } from '../../models/User';
import { resolveEffectivePermissions } from '../rbac/permissions';
import { AccessTokenPayload } from '../rbac/rbac.middleware';

const BCRYPT_ROUNDS = 10;

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, BCRYPT_ROUNDS);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function signAccessToken(user: IUser): string {
  const payload: AccessTokenPayload = {
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    tenantId: user.tenantId ? user.tenantId.toString() : null,
    permissions: Array.from(resolveEffectivePermissions(user.role, user.permissions)),
  };

  return jwt.sign(payload, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN as SignOptions['expiresIn'],
  });
}

export function signRefreshToken(user: IUser): string {
  return jwt.sign(
    { sub: user.id, type: 'refresh' },
    env.JWT_REFRESH_SECRET,
    {
      expiresIn: env.JWT_REFRESH_EXPIRES_IN as SignOptions['expiresIn'],
    }
  );
}

export function verifyRefreshToken(token: string): { sub: string; type: string } {
  return jwt.verify(token, env.JWT_REFRESH_SECRET) as { sub: string; type: string };
}

export function serializeUser(user: IUser) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    tenantId: user.tenantId ? user.tenantId.toString() : null,
    permissions: Array.from(resolveEffectivePermissions(user.role, user.permissions)),
    isActive: user.isActive,
    lastLoginAt: user.lastLoginAt ?? null,
  };
}
