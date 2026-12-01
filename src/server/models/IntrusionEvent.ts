import mongoose, { Document, Schema } from 'mongoose';

export interface IAiAnalysis {
  mitreTactic?: string;
  mitreTechniqueId?: string;
  mitreTechniqueName?: string;
  severityScore?: number;
  severityLabel?: 'Critical' | 'High' | 'Medium' | 'Low';
  summary?: string;
  recommendedAction?: string;
  suggestedFirewallRule?: string;
  analyzedAt?: Date;
  modelUsed?: string;
}

export interface IIntrusionEvent extends Document {
  eventId: string;
  sourceIp: string;
  country: string;
  countryCode: string;
  city: string;
  asn: string;
  isp: string;
  lat: number;
  lng: number;
  method: string;
  path: string;
  queryParams: Record<string, string>;
  headers: Record<string, string>;
  payload: string;
  userAgent: string;
  attackVector:
    | 'SQLi'
    | 'XSS'
    | 'Credential Stuffing'
    | 'Path Traversal'
    | 'Canary Token Leak'
    | 'Reconnaissance'
    | 'Command Injection'
    | 'Unknown';
  canaryTokenId?: mongoose.Types.ObjectId | null;
  decoyRouteId?: mongoose.Types.ObjectId | null;
  tarpitDurationMs: number;
  status: 'New' | 'Investigating' | 'Contained' | 'False Positive';
  blockedByFirewall: boolean;
  aiAnalysis?: IAiAnalysis;
  hourOfDay: number;
  timestamp: Date;
}

const aiAnalysisSchema = new Schema<IAiAnalysis>(
  {
    mitreTactic: String,
    mitreTechniqueId: String,
    mitreTechniqueName: String,
    severityScore: { type: Number, min: 1, max: 10 },
    severityLabel: { type: String, enum: ['Critical', 'High', 'Medium', 'Low'] },
    summary: String,
    recommendedAction: String,
    suggestedFirewallRule: String,
    analyzedAt: Date,
    modelUsed: String,
  },
  { _id: false }
);

const intrusionEventSchema = new Schema<IIntrusionEvent>(
  {
    eventId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    sourceIp: {
      type: String,
      required: true,
      index: true,
    },
    country: { type: String, default: 'Unknown', index: true },
    countryCode: { type: String, default: 'XX', index: true },
    city: { type: String, default: 'Unknown' },
    asn: { type: String, default: 'AS0000', index: true },
    isp: { type: String, default: 'Unknown Network' },
    lat: { type: Number, default: 0 },
    lng: { type: Number, default: 0 },
    method: { type: String, required: true },
    path: { type: String, required: true, index: true },
    queryParams: { type: Schema.Types.Mixed, default: {} },
    headers: { type: Schema.Types.Mixed, default: {} },
    payload: { type: String, default: '' },
    userAgent: { type: String, default: 'Unknown' },
    attackVector: {
      type: String,
      enum: [
        'SQLi',
        'XSS',
        'Credential Stuffing',
        'Path Traversal',
        'Canary Token Leak',
        'Reconnaissance',
        'Command Injection',
        'Unknown',
      ],
      default: 'Unknown',
      index: true,
    },
    canaryTokenId: {
      type: Schema.Types.ObjectId,
      ref: 'CanaryToken',
      default: null,
    },
    decoyRouteId: {
      type: Schema.Types.ObjectId,
      ref: 'DecoyRoute',
      default: null,
    },
    tarpitDurationMs: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['New', 'Investigating', 'Contained', 'False Positive'],
      default: 'New',
      index: true,
    },
    blockedByFirewall: { type: Boolean, default: false },
    aiAnalysis: { type: aiAnalysisSchema, default: undefined },
    hourOfDay: { type: Number, min: 0, max: 23, required: true, index: true },
    timestamp: { type: Date, default: Date.now, index: true },
  },
  { timestamps: false }
);

// Compound indexes supporting MongoDB Aggregation Pipelines
intrusionEventSchema.index({ timestamp: -1 });
intrusionEventSchema.index({ countryCode: 1, asn: 1 });
intrusionEventSchema.index({ path: 1, timestamp: -1 });
intrusionEventSchema.index({ hourOfDay: 1, attackVector: 1 });

export const IntrusionEvent = mongoose.model<IIntrusionEvent>('IntrusionEvent', intrusionEventSchema);
