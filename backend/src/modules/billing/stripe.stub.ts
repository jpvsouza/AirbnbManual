import crypto from 'crypto';
import {
  BillingProvider,
  CheckoutSessionResult,
  PortalSessionResult,
} from './billing.types';
import { TenantPlan } from '../../models/Tenant';

/**
 * Stripe Billing Provider Stub.
 * Replace internals with `import Stripe from 'stripe'` when activating live payments.
 */
export class StripeBillingStub implements BillingProvider {
  async createCheckoutSession(params: {
    tenantId: string;
    tenantName: string;
    customerEmail: string;
    planId: TenantPlan;
    successUrl: string;
    cancelUrl: string;
  }): Promise<CheckoutSessionResult> {
    const sessionId = `cs_stub_${crypto.randomBytes(12).toString('hex')}`;
    const separator = params.successUrl.includes('?') ? '&' : '?';
    return {
      provider: 'stripe_stub',
      sessionId,
      checkoutUrl: `${params.successUrl}${separator}checkout=stub&plan=${params.planId}&session_id=${sessionId}`,
      planId: params.planId,
    };
  }

  async createBillingPortalSession(params: {
    stripeCustomerId?: string;
    returnUrl: string;
  }): Promise<PortalSessionResult> {
    const separator = params.returnUrl.includes('?') ? '&' : '?';
    return {
      provider: 'stripe_stub',
      portalUrl: `${params.returnUrl}${separator}billing_portal=stub`,
    };
  }

  async handleWebhook(
    rawBody: unknown,
    _signature?: string
  ): Promise<{ received: boolean; eventType: string }> {
    const payload = (rawBody ?? {}) as { type?: string };
    return {
      received: true,
      eventType: payload.type ?? 'stub.event',
    };
  }
}

export const billingProvider: BillingProvider = new StripeBillingStub();
