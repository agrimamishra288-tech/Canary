import crypto from 'crypto';
import type { Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/authMiddleware.ts';
import { AppError } from '../middleware/errorHandler.ts';
import { CanaryToken } from '../models/CanaryToken.ts';
import { DecoyRoute } from '../models/DecoyRoute.ts';

export async function listDecoyRoutes(_req: AuthenticatedRequest, res: Response): Promise<void> {
  const routes = await DecoyRoute.find()
    .populate('createdBy', 'name email role')
    .sort({ hitCount: -1, createdAt: -1 });

  res.json({
    success: true,
    data: routes,
  });
}

export async function createDecoyRoute(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { path, method, category, description, tarpitDelayMs, fakeStatusCode, fakeResponseBody } =
    req.body as {
      path?: string;
      method?: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'ANY';
      category?: 'Auth Trap' | 'Database Export' | 'Config Leak' | 'Admin Portal' | 'Canary API';
      description?: string;
      tarpitDelayMs?: number;
      fakeStatusCode?: number;
      fakeResponseBody?: string;
    };

  if (typeof path !== 'string' || !path.startsWith('/')) {
    throw new AppError('Decoy path must be a string starting with "/".', 400);
  }
  if (typeof description !== 'string' || !description.trim()) {
    throw new AppError('Description is required.', 400);
  }

  const route = await DecoyRoute.create({
    path: path.trim(),
    method: method || 'ANY',
    category: category || 'Admin Portal',
    description: description.trim(),
    tarpitDelayMs: typeof tarpitDelayMs === 'number' ? tarpitDelayMs : 900,
    fakeStatusCode: typeof fakeStatusCode === 'number' ? fakeStatusCode : 200,
    fakeResponseBody:
      typeof fakeResponseBody === 'string' && fakeResponseBody.trim()
        ? fakeResponseBody
        : '{"status":"ok","message":"Processing request..."}',
    createdBy: req.user?.id,
  });

  res.status(201).json({
    success: true,
    message: 'Decoy route deployed.',
    data: route,
  });
}

export async function updateDecoyRoute(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { id } = req.params;
  const route = await DecoyRoute.findById(id);
  if (!route) {
    throw new AppError('Decoy route not found.', 404);
  }

  const isOwner = route.createdBy?.toString() === req.user?.id;
  if (req.user?.role !== 'admin' && !isOwner) {
    throw new AppError('Only a SOC Lead or the creator can modify this decoy route.', 403);
  }

  const { isActive, tarpitDelayMs, description, fakeStatusCode, fakeResponseBody } = req.body as {
    isActive?: boolean;
    tarpitDelayMs?: number;
    description?: string;
    fakeStatusCode?: number;
    fakeResponseBody?: string;
  };

  if (typeof isActive === 'boolean') route.isActive = isActive;
  if (typeof tarpitDelayMs === 'number') route.tarpitDelayMs = tarpitDelayMs;
  if (typeof description === 'string' && description.trim()) route.description = description.trim();
  if (typeof fakeStatusCode === 'number') route.fakeStatusCode = fakeStatusCode;
  if (typeof fakeResponseBody === 'string') route.fakeResponseBody = fakeResponseBody;

  await route.save();
  res.json({
    success: true,
    data: route,
  });
}

export async function deleteDecoyRoute(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { id } = req.params;
  const route = await DecoyRoute.findById(id);
  if (!route) {
    throw new AppError('Decoy route not found.', 404);
  }

  const isOwner = route.createdBy?.toString() === req.user?.id;
  if (req.user?.role !== 'admin' && !isOwner) {
    throw new AppError('Only a SOC Lead or the creator can delete this decoy route.', 403);
  }

  await route.deleteOne();
  res.json({
    success: true,
    message: 'Decoy route removed.',
  });
}

export async function listCanaryTokens(_req: AuthenticatedRequest, res: Response): Promise<void> {
  const tokens = await CanaryToken.find()
    .populate('createdBy', 'name email role')
    .sort({ triggerCount: -1, createdAt: -1 });

  res.json({
    success: true,
    data: tokens,
  });
}

export async function createCanaryToken(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { label, tokenType, placementHint } = req.body as {
    label?: string;
    tokenType?: 'AWS Key' | 'Database DSN' | 'Bearer JWT' | 'Webhook Secret' | 'API Key';
    placementHint?: string;
  };

  if (typeof label !== 'string' || !label.trim()) {
    throw new AppError('Canary token label is required.', 400);
  }
  if (typeof placementHint !== 'string' || !placementHint.trim()) {
    throw new AppError('Placement hint is required.', 400);
  }

  const prefixMap: Record<string, string> = {
    'AWS Key': 'AKIA_CANARY_',
    'Database DSN': 'ct_dsn_',
    'Bearer JWT': 'ct_jwt_',
    'Webhook Secret': 'whsec_canary_',
    'API Key': 'ct_live_',
  };
  const prefix = prefixMap[tokenType || 'API Key'] || 'ct_live_';
  const tokenKey = `${prefix}${crypto.randomBytes(6).toString('hex').toUpperCase()}`;

  const token = await CanaryToken.create({
    label: label.trim(),
    tokenKey,
    tokenType: tokenType || 'API Key',
    placementHint: placementHint.trim(),
    createdBy: req.user?.id,
  });

  res.status(201).json({
    success: true,
    message: 'Canary token generated.',
    data: token,
  });
}

export async function deleteCanaryToken(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { id } = req.params;
  const token = await CanaryToken.findById(id);
  if (!token) {
    throw new AppError('Canary token not found.', 404);
  }

  const isOwner = token.createdBy?.toString() === req.user?.id;
  if (req.user?.role !== 'admin' && !isOwner) {
    throw new AppError('Only a SOC Lead or the creator can revoke this canary token.', 403);
  }

  await token.deleteOne();
  res.json({
    success: true,
    message: 'Canary token deleted.',
  });
}
