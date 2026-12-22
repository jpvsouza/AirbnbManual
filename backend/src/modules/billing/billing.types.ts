import { env } from '../../config/env';
import { TenantPlan } from '../../models/Tenant';

export interface PlanDefinition {
  id: TenantPlan;
  name: string;
  tagline: string;
  priceMonthlyBrl: number;
  priceYearlyBrl: number;
  maxProperties: number | null; // null = unlimited
  maxStorageMb: number;
  stripePriceId: string;
  features: string[];
  highlighted?: boolean;
}

export const PLAN_CATALOG: PlanDefinition[] = [
  {
    id: 'free',
    name: 'Grátis',
    tagline: 'Para testar com seu primeiro imóvel',
    priceMonthlyBrl: 0,
    priceYearlyBrl: 0,
    maxProperties: 1,
    maxStorageMb: 100,
    stripePriceId: '',
    features: [
      '1 guia digital publicado',
      'Wi-Fi com QR Code instantâneo',
      'Botão flutuante de WhatsApp',
      '100 MB de mídia no Cloudflare R2',
    ],
  },
  {
    id: 'starter',
    name: 'Anfitrião',
    tagline: 'Ideal para anfitriões independentes',
    priceMonthlyBrl: 49,
    priceYearlyBrl: 39,
    maxProperties: 5,
    maxStorageMb: 1024,
    stripePriceId: env.STRIPE_PRICE_STARTER,
    features: [
      'Até 5 imóveis e guias digitais',
      'Personalização de marca (logo e cores)',
      'Recomendações locais com Google Maps',
      'QR Code para impressão em alta resolução',
      '1 GB de armazenamento R2',
    ],
  },
  {
    id: 'pro',
    name: 'Profissional',
    tagline: 'Para superhosts e gestores de carteira',
    priceMonthlyBrl: 129,
    priceYearlyBrl: 99,
    maxProperties: 25,
    maxStorageMb: 10240,
    stripePriceId: env.STRIPE_PRICE_PRO,
    highlighted: true,
    features: [
      'Até 25 imóveis publicados',
      'Múltiplos usuários com RBAC',
      'PWA offline-first com sua marca',
      'Métricas de visualizações por guia',
      '10 GB de armazenamento R2',
      'Suporte prioritário',
    ],
  },
  {
    id: 'enterprise',
    name: 'Imobiliária & Hotel',
    tagline: 'Operação de alta escala e white-label',
    priceMonthlyBrl: 349,
    priceYearlyBrl: 279,
    maxProperties: null,
    maxStorageMb: 102400,
    stripePriceId: env.STRIPE_PRICE_ENTERPRISE,
    features: [
      'Imóveis ilimitados',
      'Domínio personalizado (em breve)',
      'RBAC granular por equipe',
      '100 GB de armazenamento R2',
      'SLA dedicado e onboarding assistido',
    ],
  },
];

export interface CheckoutSessionResult {
  provider: 'stripe_stub' | 'stripe';
  sessionId: string;
  checkoutUrl: string;
  planId: TenantPlan;
}

export interface PortalSessionResult {
  provider: 'stripe_stub' | 'stripe';
  portalUrl: string;
}

export interface BillingProvider {
  createCheckoutSession(params: {
    tenantId: string;
    tenantName: string;
    customerEmail: string;
    planId: TenantPlan;
    successUrl: string;
    cancelUrl: string;
  }): Promise<CheckoutSessionResult>;

  createBillingPortalSession(params: {
    stripeCustomerId?: string;
    returnUrl: string;
  }): Promise<PortalSessionResult>;

  handleWebhook(rawBody: unknown, signature?: string): Promise<{ received: boolean; eventType: string }>;
}

export function getPlanDefinition(planId: TenantPlan): PlanDefinition {
  return PLAN_CATALOG.find((p) => p.id === planId) ?? PLAN_CATALOG[0];
}
