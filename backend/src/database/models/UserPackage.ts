import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IUserPackage extends Document {
  userId: Types.ObjectId;
  packageId: Types.ObjectId;
  boughtAt: Date;
  expiresAt: Date;
  dataRemainingBytes?: number;
  macAddress?: string;
  isActive: boolean;
  autoRenew: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const UserPackageSchema = new Schema<IUserPackage>({
  userId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  packageId: {
    type: Schema.Types.ObjectId,
    ref: 'Package',
    required: true
  },
  boughtAt: {
    type: Date,
    default: Date.now
  },
  expiresAt: {
    type: Date,
    required: true
  },
  dataRemainingBytes: {
    type: Number,
    min: 0
  },
  macAddress: {
    type: String,
    uppercase: true
  },
  isActive: {
    type: Boolean,
    default: true
  },
  autoRenew: {
    type: Boolean,
    default: false
  }
}, {
  timestamps: true
});

// Indexes
UserPackageSchema.index({ userId: 1, isActive: 1 });
UserPackageSchema.index({ expiresAt: 1 });
UserPackageSchema.index({ macAddress: 1 });

export const UserPackage = mongoose.model<IUserPackage>('UserPackage', UserPackageSchema);
