import mongoose, { Document, Schema, Types } from 'mongoose';

export type MediaPurpose = 'cover' | 'gallery' | 'logo' | 'recommendation';

export interface IMediaAsset extends Document {
  tenantId: Types.ObjectId;
  uploadedBy: Types.ObjectId;
  propertyId?: Types.ObjectId | null;
  key: string;
  publicUrl: string;
  contentType: string;
  sizeBytes: number;
  purpose: MediaPurpose;
  status: 'pending' | 'uploaded';
  createdAt: Date;
  updatedAt: Date;
}

const mediaAssetSchema = new Schema<IMediaAsset>(
  {
    tenantId: {
      type: Schema.Types.ObjectId,
      ref: 'Tenant',
      required: true,
      index: true,
    },
    uploadedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    propertyId: {
      type: Schema.Types.ObjectId,
      ref: 'Property',
      default: null,
      index: true,
    },
    key: { type: String, required: true, unique: true },
    publicUrl: { type: String, required: true },
    contentType: { type: String, required: true },
    sizeBytes: { type: Number, required: true, min: 0 },
    purpose: {
      type: String,
      enum: ['cover', 'gallery', 'logo', 'recommendation'],
      required: true,
    },
    status: {
      type: String,
      enum: ['pending', 'uploaded'],
      default: 'pending',
    },
  },
  { timestamps: true }
);

mediaAssetSchema.index({ tenantId: 1, status: 1 });

export const MediaAsset = mongoose.model<IMediaAsset>('MediaAsset', mediaAssetSchema);
