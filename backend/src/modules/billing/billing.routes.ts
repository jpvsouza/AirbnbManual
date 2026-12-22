import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../utils/helpers';
import { validateBody } from '../../middlewares/validate';
import {
  authenticate,
  enforceTenantScope,
  requirePermission,
} from '../rbac/rbac.middleware';
import { PERMISSIONS } from '../rbac/permissions';
import { Tenant } from '../../models/Tenant';
import { Property } from '../../models/Property';
import { AppError } from '../../utils/AppError';
import { PLAN_CATALOG, getPlanDefinition } from './billing.types';
import { billingProvider } from './stripe.stub';
import { recordAuditLog } from '../audit/audit.service';

const router = Router();

const checkoutSchema = z.object({
  planId: z.enum(['free', 'starter', 'pro', 'enterprise']),
  successUrl: z.string().url().optional(),
  cancelUrl: z.string().url().optional(),
});

// Public plans catalog for Landing Page & pricing UI
router.get('/plans', (_req, res) => {
  res.json({ success: true, data: PLAN_CATALOG });
});

// Current tenant subscription & usage summary
router.get(
  '/subscription',
  authenticate,
  enforceTenantScope,
  requirePermission(PERMISSIONS.BILLING_READ),
  asyncHandler(async (req, res) => {
    const tenant = await Tenant.findById(req.tenantId).lean();
    if (!tenant) throw AppError.notFound('Tenant not found');

    const propertyCount = await Property.countDocuments({ tenantId: req.tenantId });
    const plan = getPlanDefinition(tenant.plan);

    res.json({
      success: true,
      data: {
        plan,
        subscriptionStatus: tenant.subscriptionStatus,
        stripeCustomerId: tenant.stripeCustomerId ?? null,
        stripeSubscriptionId: tenant.stripeSubscriptionId ?? null,
        usage: {
          properties: propertyCount,
          maxProperties: plan.maxProperties,
          storageBytesUsed: tenant.storageBytesUsed,
          maxStorageBytes: plan.maxStorageMb * 1024 * 1024,
        },
      },
    });
  })
);

// Create checkout session (Stripe-ready stub)
router.post(
  '/checkout-session',
  authenticate,
  enforceTenantScope,
  requirePermission(PERMISSIONS.BILLING_MANAGE),
  validateBody(checkoutSchema),
  asyncHandler(async (req, res) => {
    const tenant = await Tenant.findById(req.tenantId);
    if (!tenant) throw AppError.notFound('Tenant not found');

    const { planId, successUrl, cancelUrl } = req.body as z.infer<typeof checkoutSchema>;
    const session = await billingProvider.createCheckoutSession({
      tenantId: tenant.id,
      tenantName: tenant.name,
      customerEmail: req.auth!.email,
      planId,
      successUrl: successUrl ?? 'http://localhost:5173/admin?tab=billing',
      cancelUrl: cancelUrl ?? 'http://localhost:5173/admin?tab=billing',
    });

    await recordAuditLog({
      req,
      action: 'billing.checkout.created',
      resource: 'tenant',
      resourceId: tenant.id,
      metadata: { planId, provider: session.provider },
    });

    res.json({ success: true, data: session });
  })
);

// Create customer portal session (Stripe-ready stub)
router.post(
  '/portal-session',
  authenticate,
  enforceTenantScope,
  requirePermission(PERMISSIONS.BILLING_MANAGE),
  asyncHandler(async (req, res) => {
    const tenant = await Tenant.findById(req.tenantId).lean();
    if (!tenant) throw AppError.notFound('Tenant not found');

    const portal = await billingProvider.createBillingPortalSession({
      stripeCustomerId: tenant.stripeCustomerId,
      returnUrl: 'http://localhost:5173/admin?tab=billing',
    });

    res.json({ success: true, data: portal });
  })
);

// Stripe Webhook endpoint stub
router.post(
  '/webhook',
  asyncHandler(async (req, res) => {
    const signature = req.headers['stripe-signature'] as string | undefined;
    const result = await billingProvider.handleWebhook(req.body, signature);
    res.json({ success: true, data: result });
  })
);

export const billingRoutes = router;
