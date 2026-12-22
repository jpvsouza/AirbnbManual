import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ROLE_PERMISSIONS,
  PERMISSIONS,
  resolveEffectivePermissions,
} from '../modules/rbac/permissions';
import { buildR2ObjectKey, validateMediaUpload } from '../modules/media/r2.service';
import { StripeBillingStub } from '../modules/billing/stripe.stub';
import { slugify } from '../utils/helpers';
import { createPropertySchema } from '../modules/properties/properties.validation';

describe('RBAC permissions resolution', () => {
  it('grants superadmin all platform permissions', () => {
    const perms = resolveEffectivePermissions('superadmin');
    expect(perms.has(PERMISSIONS.SUPERADMIN_TENANTS_MANAGE)).toBe(true);
    expect(perms.has(PERMISSIONS.PROPERTY_DELETE)).toBe(true);
  });

  it('restricts host role from billing and superadmin actions by default', () => {
    const perms = resolveEffectivePermissions('host');
    expect(perms.has(PERMISSIONS.PROPERTY_WRITE)).toBe(true);
    expect(perms.has(PERMISSIONS.BILLING_MANAGE)).toBe(false);
    expect(perms.has(PERMISSIONS.SUPERADMIN_TENANTS_MANAGE)).toBe(false);
  });

  it('merges explicit granular permissions with role defaults', () => {
    const perms = resolveEffectivePermissions('host', [PERMISSIONS.BILLING_READ]);
    expect(perms.has(PERMISSIONS.BILLING_READ)).toBe(true);
    expect(perms.size).toBe(DEFAULT_ROLE_PERMISSIONS.host.length + 1);
  });
});

describe('Cloudflare R2 helpers', () => {
  it('namespaces object keys strictly by tenantId and purpose', () => {
    const key = buildR2ObjectKey('tenant_123', 'cover', 'webp');
    expect(key).toMatch(/^tenants\/tenant_123\/cover\/[0-9a-f-]+\.webp$/);
  });

  it('validates allowed image mime types and rejects unsupported files', () => {
    expect(validateMediaUpload('image/webp', 500_000)).toBe('webp');
    expect(() => validateMediaUpload('application/pdf', 500_000)).toThrow();
    expect(() => validateMediaUpload('image/png', 0)).toThrow();
  });
});

describe('Stripe Billing Stub', () => {
  it('returns a checkout session structure ready for Stripe swap-in', async () => {
    const stub = new StripeBillingStub();
    const session = await stub.createCheckoutSession({
      tenantId: 't1',
      tenantName: 'Demo Host',
      customerEmail: 'host@demo.com',
      planId: 'pro',
      successUrl: 'http://localhost:5173/admin',
      cancelUrl: 'http://localhost:5173/admin',
    });

    expect(session.provider).toBe('stripe_stub');
    expect(session.sessionId).toMatch(/^cs_stub_/);
    expect(session.checkoutUrl).toContain('plan=pro');
  });
});

describe('Property validation & slugify', () => {
  it('normalizes Portuguese accents cleanly in slugs', () => {
    expect(slugify('Chalé Araucária · São José!')).toBe('chale-araucaria-sao-jose');
  });

  it('validates a complete property payload', () => {
    const result = createPropertySchema.safeParse({
      title: 'Apartamento Central',
      address: {
        formatted: 'Av. Paulista, 1000 - São Paulo, SP',
      },
      wifi: {
        ssid: 'Apto_5G',
        password: 'secret',
        encryption: 'WPA',
      },
    });
    expect(result.success).toBe(true);
  });
});
