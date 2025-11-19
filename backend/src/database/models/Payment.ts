import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IPayment extends Document {
  userId?: Types.ObjectId;
  packageId?: Types.ObjectId;
  amount: number; // in cents (KES)
  phoneNumber: string;
  provider: 'MPESA' | 'CARD' | 'CASH' | 'VOUCHER';
  providerRef?: string; // Transaction ID from provider
  checkoutRequestId?: string; // M-Pesa STK Push ID
  merchantRequestId?: string; // M-Pesa merchant request ID
  status: 'PENDING' | 'COMPLETED' | 'FAILED' | 'CANCELLED';
  rawResponse?: any;
  failureReason?: string;
  createdAt: Date;
  updatedAt: Date;
}

const PaymentSchema = new Schema<IPayment>({
  userId: {
    type: Schema.Types.ObjectId,
    ref: 'User'
  },
  packageId: {
    type: Schema.Types.ObjectId,
    ref: 'Package'
  },
  amount: {
    type: Number,
    required: true,
    min: 0
  },
  phoneNumber: {
    type: String,
    required: true
  },
  provider: {
    type: String,
    enum: ['MPESA', 'CARD', 'CASH', 'VOUCHER'],
    default: 'MPESA'
  },
  providerRef: {
    type: String,
    sparse: true
  },
  checkoutRequestId: {
    type: String
  },
  merchantRequestId: {
    type: String
  },
  status: {
    type: String,
    enum: ['PENDING', 'COMPLETED', 'FAILED', 'CANCELLED'],
    default: 'PENDING'
  },
  rawResponse: {
    type: Schema.Types.Mixed
  },
  failureReason: {
    type: String
  }
}, {
  timestamps: true
});

// Indexes
PaymentSchema.index({ userId: 1, createdAt: -1 });
PaymentSchema.index({ providerRef: 1 });
PaymentSchema.index({ checkoutRequestId: 1 });
PaymentSchema.index({ status: 1 });

export const Payment = mongoose.model<IPayment>('Payment', PaymentSchema);
