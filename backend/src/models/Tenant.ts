import mongoose, { Document, Schema } from 'mongoose';

export type TenantStatus = 'active' | 'suspended' | 'trial';
export type TenantPlan = 'free' | 'starter' | 'pro' | 'enterprise';
export type SubscriptionStatus = 'active' | 'trialing' | 'past_due' | 'canceled';

export interface TenantBranding {
  displayName?: string;
  logoUrl?: string;
  primaryColor: string;
  accentColor: string;
  defaultWhatsapp?: string;
  footerText?: string;
}

export interface ITenant extends Document {
  name: string;
  slug: string;
  status: TenantStatus;
  plan: TenantPlan;
  subscriptionStatus: SubscriptionStatus;
  stripeCustomerId?: string;
  stripeSubscriptionId?: string;
  branding: TenantBranding;
  storageBytesUsed: number;
  createdAt: Date;
  updatedAt: Date;
}

const tenantBrandingSchema = new Schema<TenantBranding>(
  {
    displayName: { type: String, trim: true, maxlength: 120 },
    logoUrl: { type: String, trim: true },
    primaryColor: { type: String, default: '#0F766E' },
    accentColor: { type: String, default: '#F59E0B' },
    defaultWhatsapp: { type: String, trim: true },
    footerText: { type: String, trim: true, maxlength: 200 },
  },
  { _id: false }
);

const tenantSchema = new Schema<ITenant>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['active', 'suspended', 'trial'],
      default: 'active',
      index: true,
    },
    plan: {
      type: String,
      enum: ['free', 'starter', 'pro', 'enterprise'],
      default: 'starter',
      index: true,
    },
    subscriptionStatus: {
      type: String,
      enum: ['active', 'trialing', 'past_due', 'canceled'],
      default: 'trialing',
    },
    stripeCustomerId: { type: String, trim: true, sparse: true, index: true },
    stripeSubscriptionId: { type: String, trim: true, sparse: true },
    branding: {
      type: tenantBrandingSchema,
      default: () => ({
        primaryColor: '#0F766E',
        accentColor: '#F59E0B',
      }),
    },
    storageBytesUsed: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

export const Tenant = mongoose.model<ITenant>('Tenant', tenantSchema);
