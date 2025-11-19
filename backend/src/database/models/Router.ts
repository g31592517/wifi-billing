import mongoose, { Schema, Document } from 'mongoose';

export interface IRouter extends Document {
  name: string;
  ipAddress: string;
  sharedSecret: string;
  location?: string;
  isActive: boolean;
  coaPort: number;
  lastSeen?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const RouterSchema = new Schema<IRouter>({
  name: {
    type: String,
    required: true,
    trim: true
  },
  ipAddress: {
    type: String,
    required: true,
    unique: true
  },
  sharedSecret: {
    type: String,
    required: true
  },
  location: {
    type: String,
    trim: true
  },
  isActive: {
    type: Boolean,
    default: true
  },
  coaPort: {
    type: Number,
    default: 1700
  },
  lastSeen: {
    type: Date
  }
}, {
  timestamps: true
});

// Indexes
RouterSchema.index({ ipAddress: 1 });
RouterSchema.index({ isActive: 1 });

export const Router = mongoose.model<IRouter>('Router', RouterSchema);
