import mongoose, { Schema, Document } from 'mongoose';

export interface IPackage extends Document {
  name: string;
  description?: string;
  durationHours: number;
  priceKes: number; // in cents
  dataLimitMb?: number; // null = unlimited
  uploadSpeedKbps: number;
  downloadSpeedKbps: number;
  burstUploadKbps?: number;
  burstDownloadKbps?: number;
  priority: number; // 1-8, lower is higher priority
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const PackageSchema = new Schema<IPackage>({
  name: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    trim: true
  },
  durationHours: {
    type: Number,
    required: true,
    min: 1
  },
  priceKes: {
    type: Number,
    required: true,
    min: 0
  },
  dataLimitMb: {
    type: Number,
    min: 0
  },
  uploadSpeedKbps: {
    type: Number,
    required: true,
    min: 64
  },
  downloadSpeedKbps: {
    type: Number,
    required: true,
    min: 64
  },
  burstUploadKbps: {
    type: Number,
    min: 0
  },
  burstDownloadKbps: {
    type: Number,
    min: 0
  },
  priority: {
    type: Number,
    default: 8,
    min: 1,
    max: 8
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

// Indexes
PackageSchema.index({ isActive: 1 });
PackageSchema.index({ priceKes: 1 });

export const Package = mongoose.model<IPackage>('Package', PackageSchema);
