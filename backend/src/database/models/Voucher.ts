import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IVoucher extends Document {
  code: string;
  packageId: Types.ObjectId;
  batchId?: string;
  expiresAt: Date;
  usedByUserId?: Types.ObjectId;
  usedAt?: Date;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const VoucherSchema = new Schema<IVoucher>({
  code: {
    type: String,
    required: true,
    unique: true,
    uppercase: true
  },
  packageId: {
    type: Schema.Types.ObjectId,
    ref: 'Package',
    required: true
  },
  batchId: {
    type: String
  },
  expiresAt: {
    type: Date,
    required: true
  },
  usedByUserId: {
    type: Schema.Types.ObjectId,
    ref: 'User'
  },
  usedAt: {
    type: Date
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

// Indexes
VoucherSchema.index({ code: 1 });
VoucherSchema.index({ packageId: 1 });
VoucherSchema.index({ batchId: 1 });
VoucherSchema.index({ isActive: 1, expiresAt: 1 });

export const Voucher = mongoose.model<IVoucher>('Voucher', VoucherSchema);
