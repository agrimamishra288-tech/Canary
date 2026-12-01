import mongoose, { Document, Schema } from 'mongoose';

export interface ICanaryToken extends Document {
  label: string;
  tokenKey: string;
  tokenType: 'AWS Key' | 'Database DSN' | 'Bearer JWT' | 'Webhook Secret' | 'API Key';
  placementHint: string;
  isActive: boolean;
  triggerCount: number;
  lastTriggeredAt?: Date;
  createdBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const canaryTokenSchema = new Schema<ICanaryToken>(
  {
    label: {
      type: String,
      required: [true, 'Canary token label is required'],
      trim: true,
      maxlength: 100,
    },
    tokenKey: {
      type: String,
      required: [true, 'Token key is required'],
      unique: true,
      trim: true,
      index: true,
    },
    tokenType: {
      type: String,
      enum: ['AWS Key', 'Database DSN', 'Bearer JWT', 'Webhook Secret', 'API Key'],
      default: 'API Key',
    },
    placementHint: {
      type: String,
      required: [true, 'Placement hint is required'],
      trim: true,
      maxlength: 160,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    triggerCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    lastTriggeredAt: {
      type: Date,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  { timestamps: true }
);

export const CanaryToken = mongoose.model<ICanaryToken>('CanaryToken', canaryTokenSchema);
