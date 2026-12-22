import { Request } from 'express';
import { AuditLog } from '../../models/AuditLog';

interface AuditInput {
  req?: Request;
  action: string;
  resource: string;
  resourceId?: string;
  tenantId?: string | null;
  metadata?: Record<string, unknown>;
}

export async function recordAuditLog(input: AuditInput): Promise<void> {
  try {
    const auth = input.req?.auth;
    await AuditLog.create({
      actorId: auth?.userId ?? null,
      actorEmail: auth?.email,
      actorRole: auth?.role,
      tenantId: input.tenantId !== undefined ? input.tenantId : (auth?.tenantId ?? null),
      action: input.action,
      resource: input.resource,
      resourceId: input.resourceId,
      metadata: input.metadata ?? {},
      ip: input.req?.ip,
    });
  } catch (error) {
    // Audit logging should never break primary business operations
    console.warn('Failed to write audit log:', error);
  }
}
