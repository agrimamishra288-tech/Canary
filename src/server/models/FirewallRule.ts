import mongoose, { Document, Schema } from 'mongoose';

export interface IFirewallRule extends Document {
  ipOrCidr: string;
  action: 'BLOCK' | 'TARPIT_MAX';
  reason: string;
  mitreTechniqueId?: string;
  ruleSyntax: string;
  source: 'AI Auto-Generated' | 'SOC Lead Manual';
  isActive: boolean;
  hitCount: number;
  relatedIntrusionId?: mongoose.Types.ObjectId | null;
  createdBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const firewallRuleSchema = new Schema<IFirewallRule>(
  {
    ipOrCidr: {
      type: String,
      required: [true, 'IP address or CIDR is required'],
      unique: true,
      trim: true,
      index: true,
    },
    action: {
      type: String,
      enum: ['BLOCK', 'TARPIT_MAX'],
      default: 'BLOCK',
    },
    reason: {
      type: String,
      required: [true, 'Block reason is required'],
      trim: true,
      maxlength: 240,
    },
    mitreTechniqueId: {
      type: String,
      trim: true,
    },
    ruleSyntax: {
      type: String,
      required: true,
      trim: true,
    },
    source: {
      type: String,
      enum: ['AI Auto-Generated', 'SOC Lead Manual'],
      default: 'SOC Lead Manual',
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    hitCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    relatedIntrusionId: {
      type: Schema.Types.ObjectId,
      ref: 'IntrusionEvent',
      default: null,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  { timestamps: true }
);

export const FirewallRule = mongoose.model<IFirewallRule>('FirewallRule', firewallRuleSchema);
