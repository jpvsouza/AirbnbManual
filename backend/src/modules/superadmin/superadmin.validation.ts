import { z } from 'zod';

export const createTenantSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9-]+$/)
    .min(2)
    .max(72)
    .optional(),
  plan: z.enum(['free', 'starter', 'pro', 'enterprise']).default('starter'),
  status: z.enum(['active', 'suspended', 'trial']).default('active'),
  adminName: z.string().trim().min(2).max(120),
  adminEmail: z.string().trim().email().toLowerCase(),
  adminPassword: z.string().min(8).max(100),
});

export const updateTenantSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  status: z.enum(['active', 'suspended', 'trial']).optional(),
  plan: z.enum(['free', 'starter', 'pro', 'enterprise']).optional(),
  subscriptionStatus: z.enum(['active', 'trialing', 'past_due', 'canceled']).optional(),
});
