import mongoose, { Schema, Document, Types } from 'mongoose';

export interface ISession extends Document {
  userId?: Types.ObjectId;
  userPackageId?: Types.ObjectId;
  nasIpAddress: string;
  callingStationId: string; // Client MAC address
  calledStationId?: string; // Hotspot MAC/SSID
  acctSessionId: string;
  acctUniqueId?: string;
  framedIpAddress?: string;
  inputOctets: number;
  outputOctets: number;
  inputGigawords: number;
  outputGigawords: number;
  sessionTime: number; // in seconds
  idleTime: number; // in seconds
  startedAt: Date;
  endedAt?: Date;
  terminateCause?: string;
  status: 'ACTIVE' | 'STOPPED' | 'EXPIRED';
  createdAt: Date;
  updatedAt: Date;
}

const SessionSchema = new Schema<ISession>({
  userId: {
    type: Schema.Types.ObjectId,
    ref: 'User'
  },
  userPackageId: {
    type: Schema.Types.ObjectId,
    ref: 'UserPackage'
  },
  nasIpAddress: {
    type: String,
    required: true
  },
  callingStationId: {
    type: String,
    required: true,
    uppercase: true
  },
  calledStationId: {
    type: String,
    uppercase: true
  },
  acctSessionId: {
    type: String,
    required: true
  },
  acctUniqueId: {
    type: String
  },
  framedIpAddress: {
    type: String
  },
  inputOctets: {
    type: Number,
    default: 0,
    min: 0
  },
  outputOctets: {
    type: Number,
    default: 0,
    min: 0
  },
  inputGigawords: {
    type: Number,
    default: 0,
    min: 0
  },
  outputGigawords: {
    type: Number,
    default: 0,
    min: 0
  },
  sessionTime: {
    type: Number,
    default: 0,
    min: 0
  },
  idleTime: {
    type: Number,
    default: 0,
    min: 0
  },
  startedAt: {
    type: Date,
    default: Date.now
  },
  endedAt: {
    type: Date
  },
  terminateCause: {
    type: String
  },
  status: {
    type: String,
    enum: ['ACTIVE', 'STOPPED', 'EXPIRED'],
    default: 'ACTIVE'
  }
}, {
  timestamps: true
});

// Indexes
SessionSchema.index({ acctSessionId: 1 });
SessionSchema.index({ callingStationId: 1 });
SessionSchema.index({ nasIpAddress: 1 });
SessionSchema.index({ userId: 1, status: 1 });
SessionSchema.index({ status: 1, startedAt: -1 });

export const Session = mongoose.model<ISession>('Session', SessionSchema);
