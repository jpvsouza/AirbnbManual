import mongoose, { Document, Schema, Types } from 'mongoose';
import { Role } from '../modules/rbac/permissions';

export interface IUser extends Document {
  name: string;
  email: string;
  passwordHash: string;
  role: Role;
  tenantId: Types.ObjectId | null;
  permissions: string[];
  refreshTokenHash?: string | null;
  isActive: boolean;
  lastLoginAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: ['superadmin', 'admin', 'host'],
      default: 'admin',
      index: true,
    },
    tenantId: {
      type: Schema.Types.ObjectId,
      ref: 'Tenant',
      default: null,
      index: true,
    },
    permissions: {
      type: [String],
      default: [],
    },
    refreshTokenHash: { type: String, default: null, select: false },
    isActive: { type: Boolean, default: true },
    lastLoginAt: { type: Date },
  },
  { timestamps: true }
);

userSchema.index({ tenantId: 1, role: 1 });

export const User = mongoose.model<IUser>('User', userSchema);
