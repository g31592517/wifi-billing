import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IRadiusAttribute extends Document {
  packageId?: Types.ObjectId;
  attributeName: string;
  attributeValue: string;
  attributeType: 'REPLY' | 'CHECK';
  operator: '=' | ':=' | '==' | '+=' | '!=' | '>' | '>=' | '<' | '<=';
  description?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const RadiusAttributeSchema = new Schema<IRadiusAttribute>({
  packageId: {
    type: Schema.Types.ObjectId,
    ref: 'Package'
  },
  attributeName: {
    type: String,
    required: true
  },
  attributeValue: {
    type: String,
    required: true
  },
  attributeType: {
    type: String,
    enum: ['REPLY', 'CHECK'],
    default: 'REPLY'
  },
  operator: {
    type: String,
    enum: ['=', ':=', '==', '+=', '!=', '>', '>=', '<', '<='],
    default: ':='
  },
  description: {
    type: String
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

// Indexes
RadiusAttributeSchema.index({ packageId: 1 });
RadiusAttributeSchema.index({ attributeName: 1 });

export const RadiusAttribute = mongoose.model<IRadiusAttribute>('RadiusAttribute', RadiusAttributeSchema);
