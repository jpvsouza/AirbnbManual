import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env';
import { AppError } from '../../utils/AppError';
import { Tenant } from '../../models/Tenant';
import { Permission, Role, resolveEffectivePermissions } from './permissions';

export interface AccessTokenPayload {
  sub: string;
  email: string;
  name: string;
  role: Role;
  tenantId: string | null;
  permissions: string[];
}

export function authenticate(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    next(AppError.unauthorized('Missing or invalid Authorization header'));
    return;
  }

  const token = header.slice(7).trim();
  try {
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessTokenPayload;
    req.auth = {
      userId: payload.sub,
      email: payload.email,
      name: payload.name,
      role: payload.role,
      tenantId: payload.tenantId,
      permissions: payload.permissions ?? [],
    };
    if (payload.tenantId) {
      req.tenantId = payload.tenantId;
    }
    next();
  } catch {
    next(AppError.unauthorized('Access token is invalid or expired'));
  }
}

export function requireRole(...allowedRoles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth) {
      next(AppError.unauthorized());
      return;
    }
    if (!allowedRoles.includes(req.auth.role)) {
      next(AppError.forbidden(`Role "${req.auth.role}" is not allowed to perform this action`));
      return;
    }
    next();
  };
}

export function requirePermission(...required: Permission[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth) {
      next(AppError.unauthorized());
      return;
    }
    const effective = resolveEffectivePermissions(req.auth.role, req.auth.permissions);
    const missing = required.filter((perm) => !effective.has(perm));
    if (missing.length > 0) {
      next(AppError.forbidden(`Missing required permission(s): ${missing.join(', ')}`));
      return;
    }
    next();
  };
}

/**
 * Enforces strict multi-tenant isolation.
 * - For admin/host users, always locks req.tenantId to req.auth.tenantId and verifies tenant is not suspended.
 * - For superadmin, allows optional X-Tenant-Id header impersonation when calling tenant-scoped endpoints.
 */
export async function enforceTenantScope(
  req: Request,
  _res: Response,
  next: NextFunction
) {
  try {
    if (!req.auth) {
      throw AppError.unauthorized();
    }

    let resolvedTenantId = req.auth.tenantId;

    if (req.auth.role === 'superadmin') {
      const headerTenant = req.headers['x-tenant-id'];
      if (typeof headerTenant === 'string' && headerTenant.trim().length > 0) {
        resolvedTenantId = headerTenant.trim();
      }
    }

    if (!resolvedTenantId) {
      throw AppError.forbidden('Tenant scope is required for this operation');
    }

    const tenant = await Tenant.findById(resolvedTenantId).select('status').lean();
    if (!tenant) {
      throw AppError.notFound('Tenant not found');
    }
    if (tenant.status === 'suspended' && req.auth.role !== 'superadmin') {
      throw AppError.forbidden('Your organization account is currently suspended');
    }

    req.tenantId = resolvedTenantId;
    next();
  } catch (err) {
    next(err);
  }
}
