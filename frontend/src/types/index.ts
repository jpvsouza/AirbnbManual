export type Role = 'superadmin' | 'admin' | 'host';
export type TenantStatus = 'active' | 'suspended' | 'trial';
export type TenantPlan = 'free' | 'starter' | 'pro' | 'enterprise';

export interface TenantBranding {
  displayName?: string;
  logoUrl?: string;
  primaryColor: string;
  accentColor: string;
  defaultWhatsapp?: string;
  footerText?: string;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  tenantId: string | null;
  permissions: string[];
  isActive: boolean;
  lastLoginAt: string | null;
}

export interface TenantSummary {
  id: string;
  name: string;
  slug: string;
  status: TenantStatus;
  plan: TenantPlan;
  subscriptionStatus?: string;
  branding: TenantBranding;
  storageBytesUsed?: number;
  stats?: {
    totalProperties: number;
    publishedProperties: number;
    totalGuideViews: number;
  };
}

export interface PropertyAddress {
  street: string;
  number?: string;
  complement?: string;
  neighborhood?: string;
  city: string;
  state?: string;
  zipCode?: string;
  country: string;
  formatted: string;
}

export interface PropertyCoordinates {
  lat?: number;
  lng?: number;
}

export interface CheckInInfo {
  time: string;
  instructions: string;
  accessType?: 'lockbox' | 'smartlock' | 'in_person' | 'reception' | 'other';
  accessCode?: string;
  steps: string[];
}

export interface CheckOutInfo {
  time: string;
  instructions?: string;
  checklist: string[];
}

export interface WifiInfo {
  ssid: string;
  password: string;
  encryption: 'WPA' | 'WEP' | 'nopass';
  notes?: string;
}

export interface HouseRule {
  id: string;
  category: 'quiet_hours' | 'pets' | 'smoking' | 'trash' | 'parking' | 'guests' | 'general';
  title: string;
  description?: string;
  allowed: boolean;
}

export interface LocalRecommendation {
  id: string;
  category: 'restaurant' | 'cafe' | 'market' | 'pharmacy' | 'tour' | 'other';
  name: string;
  description: string;
  imageUrl?: string;
  googleMapsUrl: string;
  distance?: string;
}

export interface PropertyRecord {
  _id: string;
  id?: string;
  tenantId: string;
  slug: string;
  title: string;
  subtitle?: string;
  welcomeMessage?: string;
  coverImageUrl?: string;
  galleryUrls: string[];
  address: PropertyAddress;
  coordinates?: PropertyCoordinates;
  checkIn: CheckInInfo;
  checkOut: CheckOutInfo;
  wifi: WifiInfo;
  houseRules: HouseRule[];
  whatsappNumber: string;
  recommendations: LocalRecommendation[];
  isPublished: boolean;
  viewCount: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface PublicGuestGuide {
  property: Omit<PropertyRecord, '_id' | 'tenantId' | 'isPublished' | 'viewCount'> & {
    id: string;
  };
  branding: {
    hostName: string;
    logoUrl: string;
    primaryColor: string;
    accentColor: string;
    footerText: string;
  };
}

export interface PlanDefinition {
  id: TenantPlan;
  name: string;
  tagline: string;
  priceMonthlyBrl: number;
  priceYearlyBrl: number;
  maxProperties: number | null;
  maxStorageMb: number;
  stripePriceId: string;
  features: string[];
  highlighted?: boolean;
}

export interface SuperadminMetrics {
  tenants: {
    total: number;
    active: number;
    suspended: number;
    byPlan: Record<string, number>;
  };
  users: { total: number };
  properties: {
    total: number;
    published: number;
    totalGuideViews: number;
  };
  storage: { totalBytesUsed: number };
  billing: { estimatedMrrBrl: number };
}

export interface SuperadminTenantRow {
  id: string;
  name: string;
  slug: string;
  status: TenantStatus;
  plan: TenantPlan;
  subscriptionStatus: string;
  storageBytesUsed: number;
  mediaAssetCount: number;
  totalProperties: number;
  publishedProperties: number;
  totalGuideViews: number;
  userCount: number;
  createdAt: string;
}

export interface AuditLogEntry {
  _id: string;
  actorEmail?: string;
  actorRole?: string;
  action: string;
  resource: string;
  resourceId?: string;
  metadata?: Record<string, unknown>;
  ip?: string;
  createdAt: string;
}
