export type Role = 'superadmin' | 'admin' | 'host';

export const PERMISSIONS = {
  // Properties & Guides
  PROPERTY_READ: 'property:read',
  PROPERTY_WRITE: 'property:write',
  PROPERTY_DELETE: 'property:delete',
  PROPERTY_PUBLISH: 'property:publish',

  // Media (Cloudflare R2)
  MEDIA_UPLOAD: 'media:upload',
  MEDIA_DELETE: 'media:delete',

  // Tenant settings & branding
  TENANT_READ: 'tenant:read',
  TENANT_UPDATE: 'tenant:update',
  TENANT_USERS_MANAGE: 'tenant:users:manage',

  // Billing
  BILLING_READ: 'billing:read',
  BILLING_MANAGE: 'billing:manage',

  // Superadmin global scope
  SUPERADMIN_TENANTS_MANAGE: 'superadmin:tenants:manage',
  SUPERADMIN_METRICS_READ: 'superadmin:metrics:read',
  SUPERADMIN_AUDIT_READ: 'superadmin:audit:read',
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const DEFAULT_ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  host: [
    PERMISSIONS.PROPERTY_READ,
    PERMISSIONS.PROPERTY_WRITE,
    PERMISSIONS.PROPERTY_PUBLISH,
    PERMISSIONS.MEDIA_UPLOAD,
    PERMISSIONS.TENANT_READ,
  ],
  admin: [
    PERMISSIONS.PROPERTY_READ,
    PERMISSIONS.PROPERTY_WRITE,
    PERMISSIONS.PROPERTY_DELETE,
    PERMISSIONS.PROPERTY_PUBLISH,
    PERMISSIONS.MEDIA_UPLOAD,
    PERMISSIONS.MEDIA_DELETE,
    PERMISSIONS.TENANT_READ,
    PERMISSIONS.TENANT_UPDATE,
    PERMISSIONS.TENANT_USERS_MANAGE,
    PERMISSIONS.BILLING_READ,
    PERMISSIONS.BILLING_MANAGE,
  ],
  superadmin: Object.values(PERMISSIONS),
};

export function resolveEffectivePermissions(
  role: Role,
  explicitPermissions: string[] = []
): Set<string> {
  const defaults = DEFAULT_ROLE_PERMISSIONS[role] ?? [];
  return new Set<string>([...defaults, ...explicitPermissions]);
}
