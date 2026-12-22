import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IPropertyAddress {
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

export interface ICoordinates {
  lat?: number;
  lng?: number;
}

export interface ICheckInInfo {
  time: string;
  instructions: string;
  accessType?: 'lockbox' | 'smartlock' | 'in_person' | 'reception' | 'other';
  accessCode?: string;
  steps: string[];
}

export interface ICheckOutInfo {
  time: string;
  instructions?: string;
  checklist: string[];
}

export interface IWifiInfo {
  ssid: string;
  password: string;
  encryption: 'WPA' | 'WEP' | 'nopass';
  notes?: string;
}

export interface IHouseRule {
  id: string;
  category: 'quiet_hours' | 'pets' | 'smoking' | 'trash' | 'parking' | 'guests' | 'general';
  title: string;
  description?: string;
  allowed: boolean;
}

export interface IRecommendation {
  id: string;
  category: 'restaurant' | 'cafe' | 'market' | 'pharmacy' | 'tour' | 'other';
  name: string;
  description: string;
  imageUrl?: string;
  googleMapsUrl: string;
  distance?: string;
}

export interface IProperty extends Document {
  tenantId: Types.ObjectId;
  slug: string;
  title: string;
  subtitle?: string;
  welcomeMessage?: string;
  coverImageUrl?: string;
  galleryUrls: string[];
  address: IPropertyAddress;
  coordinates?: ICoordinates;
  checkIn: ICheckInInfo;
  checkOut: ICheckOutInfo;
  wifi: IWifiInfo;
  houseRules: IHouseRule[];
  whatsappNumber: string;
  recommendations: IRecommendation[];
  isPublished: boolean;
  viewCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const addressSchema = new Schema<IPropertyAddress>(
  {
    street: { type: String, default: '' },
    number: { type: String, default: '' },
    complement: { type: String, default: '' },
    neighborhood: { type: String, default: '' },
    city: { type: String, default: '' },
    state: { type: String, default: '' },
    zipCode: { type: String, default: '' },
    country: { type: String, default: 'Brasil' },
    formatted: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const coordinatesSchema = new Schema<ICoordinates>(
  {
    lat: { type: Number },
    lng: { type: Number },
  },
  { _id: false }
);

const checkInSchema = new Schema<ICheckInInfo>(
  {
    time: { type: String, default: '15:00' },
    instructions: { type: String, default: '' },
    accessType: {
      type: String,
      enum: ['lockbox', 'smartlock', 'in_person', 'reception', 'other'],
      default: 'smartlock',
    },
    accessCode: { type: String, default: '' },
    steps: { type: [String], default: [] },
  },
  { _id: false }
);

const checkOutSchema = new Schema<ICheckOutInfo>(
  {
    time: { type: String, default: '11:00' },
    instructions: { type: String, default: '' },
    checklist: { type: [String], default: [] },
  },
  { _id: false }
);

const wifiSchema = new Schema<IWifiInfo>(
  {
    ssid: { type: String, default: '' },
    password: { type: String, default: '' },
    encryption: {
      type: String,
      enum: ['WPA', 'WEP', 'nopass'],
      default: 'WPA',
    },
    notes: { type: String, default: '' },
  },
  { _id: false }
);

const houseRuleSchema = new Schema<IHouseRule>(
  {
    id: { type: String, required: true },
    category: {
      type: String,
      enum: ['quiet_hours', 'pets', 'smoking', 'trash', 'parking', 'guests', 'general'],
      default: 'general',
    },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    allowed: { type: Boolean, default: false },
  },
  { _id: false }
);

const recommendationSchema = new Schema<IRecommendation>(
  {
    id: { type: String, required: true },
    category: {
      type: String,
      enum: ['restaurant', 'cafe', 'market', 'pharmacy', 'tour', 'other'],
      default: 'restaurant',
    },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    imageUrl: { type: String, default: '' },
    googleMapsUrl: { type: String, required: true, trim: true },
    distance: { type: String, default: '' },
  },
  { _id: false }
);

const propertySchema = new Schema<IProperty>(
  {
    tenantId: {
      type: Schema.Types.ObjectId,
      ref: 'Tenant',
      required: true,
      index: true,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    subtitle: { type: String, trim: true, maxlength: 200 },
    welcomeMessage: { type: String, default: '' },
    coverImageUrl: { type: String, default: '' },
    galleryUrls: { type: [String], default: [] },
    address: { type: addressSchema, required: true },
    coordinates: { type: coordinatesSchema },
    checkIn: { type: checkInSchema, default: () => ({ time: '15:00', instructions: '', steps: [] }) },
    checkOut: { type: checkOutSchema, default: () => ({ time: '11:00', checklist: [] }) },
    wifi: {
      type: wifiSchema,
      default: () => ({ ssid: '', password: '', encryption: 'WPA' }),
    },
    houseRules: { type: [houseRuleSchema], default: [] },
    whatsappNumber: { type: String, default: '' },
    recommendations: { type: [recommendationSchema], default: [] },
    isPublished: { type: Boolean, default: false, index: true },
    viewCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

propertySchema.index({ tenantId: 1, isPublished: 1 });
propertySchema.index({ tenantId: 1, createdAt: -1 });

export const Property = mongoose.model<IProperty>('Property', propertySchema);
