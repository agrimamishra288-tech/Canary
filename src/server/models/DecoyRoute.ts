import mongoose, { Document, Schema } from 'mongoose';

export interface IDecoyRoute extends Document {
  path: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'ANY';
  category: 'Auth Trap' | 'Database Export' | 'Config Leak' | 'Admin Portal' | 'Canary API';
  description: string;
  tarpitDelayMs: number;
  fakeStatusCode: number;
  fakeResponseBody: string;
  isActive: boolean;
  hitCount: number;
  createdBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const decoyRouteSchema = new Schema<IDecoyRoute>(
  {
    path: {
      type: String,
      required: [true, 'Decoy route path is required'],
      unique: true,
      trim: true,
      validate: {
        validator: (v: string) => v.startsWith('/'),
        message: 'Decoy path must start with /',
      },
      index: true,
    },
    method: {
      type: String,
      enum: ['GET', 'POST', 'PUT', 'DELETE', 'ANY'],
      default: 'ANY',
    },
    category: {
      type: String,
      enum: ['Auth Trap', 'Database Export', 'Config Leak', 'Admin Portal', 'Canary API'],
      default: 'Admin Portal',
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      maxlength: 240,
    },
    tarpitDelayMs: {
      type: Number,
      default: 900,
      min: [0, 'Tarpit delay cannot be negative'],
      max: [10000, 'Tarpit delay cannot exceed 10,000ms'],
    },
    fakeStatusCode: {
      type: Number,
      default: 200,
      min: 200,
      max: 599,
    },
    fakeResponseBody: {
      type: String,
      default: '{"status":"ok","message":"Processing request..."}',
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
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  { timestamps: true }
);

export const DecoyRoute = mongoose.model<IDecoyRoute>('DecoyRoute', decoyRouteSchema);
