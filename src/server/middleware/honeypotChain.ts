import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.ts';
import { intrusionBus, type IntrusionEventPayload } from '../events/intrusionBus.ts';
import { CanaryToken, type ICanaryToken } from '../models/CanaryToken.ts';
import { DecoyRoute, type IDecoyRoute } from '../models/DecoyRoute.ts';
import { FirewallRule, type IFirewallRule } from '../models/FirewallRule.ts';
import { IntrusionEvent } from '../models/IntrusionEvent.ts';
import { analyzeIntrusionWithGemini } from '../services/aiThreatService.ts';
import { detectAttackVector, resolveIpGeoIntel, type GeoIntel } from '../services/geoLookupService.ts';

export interface TrapContext {
  sourceIp: string;
  geo: GeoIntel;
  headers: Record<string, string>;
  queryParams: Record<string, string>;
  payload: string;
  userAgent: string;
  decoyRoute: IDecoyRoute | null;
  canaryToken: ICanaryToken | null;
  firewallRule: IFirewallRule | null;
  tarpitDurationMs: number;
}

export interface TrappedRequest extends Request {
  trapContext?: TrapContext;
}

function sanitizeHeaders(rawHeaders: Request['headers']): Record<string, string> {
  const safe: Record<string, string> = {};
  const allowKeys = [
    'user-agent',
    'content-type',
    'accept',
    'x-forwarded-for',
    'x-canary-probe-ip',
    'x-api-key',
    'authorization',
    'referer',
    'host',
  ];

  for (const key of allowKeys) {
    const val = rawHeaders[key];
    if (typeof val === 'string') {
      safe[key] = val.slice(0, 512);
    } else if (Array.isArray(val) && val.length > 0) {
      safe[key] = val.join(', ').slice(0, 512);
    }
  }
  return safe;
}

function serializePayload(req: Request): string {
  try {
    if (req.body && typeof req.body === 'object' && Object.keys(req.body).length > 0) {
      return JSON.stringify(req.body).slice(0, 8192);
    }
    if (typeof req.body === 'string' && req.body.trim().length > 0) {
      return req.body.slice(0, 8192);
    }
    if (req.query && Object.keys(req.query).length > 0) {
      return JSON.stringify(req.query).slice(0, 4096);
    }
    return '';
  } catch {
    return '[unserializable payload]';
  }
}

function extractClientIp(req: Request): string {
  const probeHeader = req.headers['x-canary-probe-ip'];
  if (typeof probeHeader === 'string' && probeHeader.trim()) {
    return probeHeader.trim();
  }
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket.remoteAddress || '127.0.0.1';
}

function toEventPayload(doc: InstanceType<typeof IntrusionEvent>): IntrusionEventPayload {
  return {
    _id: doc._id.toString(),
    eventId: doc.eventId,
    sourceIp: doc.sourceIp,
    country: doc.country,
    countryCode: doc.countryCode,
    city: doc.city,
    asn: doc.asn,
    isp: doc.isp,
    lat: doc.lat,
    lng: doc.lng,
    method: doc.method,
    path: doc.path,
    attackVector: doc.attackVector,
    payload: doc.payload,
    userAgent: doc.userAgent,
    tarpitDurationMs: doc.tarpitDurationMs,
    blockedByFirewall: doc.blockedByFirewall,
    status: doc.status,
    hourOfDay: doc.hourOfDay,
    timestamp: doc.timestamp,
    aiAnalysis: doc.aiAnalysis
      ? {
          mitreTactic: doc.aiAnalysis.mitreTactic,
          mitreTechniqueId: doc.aiAnalysis.mitreTechniqueId,
          mitreTechniqueName: doc.aiAnalysis.mitreTechniqueName,
          severityScore: doc.aiAnalysis.severityScore,
          severityLabel: doc.aiAnalysis.severityLabel,
          summary: doc.aiAnalysis.summary,
          recommendedAction: doc.aiAnalysis.recommendedAction,
          suggestedFirewallRule: doc.aiAnalysis.suggestedFirewallRule,
          analyzedAt: doc.aiAnalysis.analyzedAt,
          modelUsed: doc.aiAnalysis.modelUsed,
        }
      : undefined,
  };
}

/**
 * Middleware 1: Inspect active FirewallRule blocklist before processing trap.
 */
export async function firewallGateMiddleware(
  req: TrappedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const sourceIp = extractClientIp(req);
    const geo = resolveIpGeoIntel(sourceIp);
    const activeRule = await FirewallRule.findOne({ ipOrCidr: geo.ip, isActive: true });

    if (activeRule) {
      await FirewallRule.updateOne({ _id: activeRule._id }, { $inc: { hitCount: 1 } });
    }

    req.trapContext = {
      sourceIp: geo.ip,
      geo,
      headers: sanitizeHeaders(req.headers),
      queryParams: Object.fromEntries(
        Object.entries(req.query || {}).map(([k, v]) => [k, String(v).slice(0, 512)])
      ),
      payload: serializePayload(req),
      userAgent: (req.headers['user-agent'] || 'Unknown').toString().slice(0, 256),
      decoyRoute: null,
      canaryToken: null,
      firewallRule: activeRule,
      tarpitDurationMs: 0,
    };

    next();
  } catch (err) {
    next(err);
  }
}

/**
 * Middleware 2: Fingerprint headers, resolve matching DecoyRoute & CanaryToken strings.
 */
export async function fingerprintMiddleware(
  req: TrappedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const ctx = req.trapContext!;
    const requestPath = req.path;

    const upperMethod = req.method.toUpperCase() as IDecoyRoute['method'];
    const decoy = await DecoyRoute.findOne({
      path: requestPath,
      isActive: true,
      $or: [{ method: 'ANY' }, { method: upperMethod }],
    });

    ctx.decoyRoute = decoy;

    // Check if any active CanaryToken appears in path, headers, or payload
    const activeTokens = await CanaryToken.find({ isActive: true });
    const searchable = `${req.originalUrl} ${ctx.payload} ${JSON.stringify(ctx.headers)}`;
    const matchedToken = activeTokens.find((t) => searchable.includes(t.tokenKey)) || null;
    ctx.canaryToken = matchedToken;

    next();
  } catch (err) {
    next(err);
  }
}

/**
 * Middleware 3: Tarpit stall — deliberately slows attacker scanner threads asynchronously.
 */
export async function tarpitStallMiddleware(
  req: TrappedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const ctx = req.trapContext!;
    let delay = env.TARPIT_DELAY_MS;

    if (ctx.firewallRule?.action === 'TARPIT_MAX') {
      delay = 2500;
    } else if (ctx.firewallRule?.action === 'BLOCK') {
      delay = 80;
    } else if (ctx.decoyRoute) {
      delay = Math.min(ctx.decoyRoute.tarpitDelayMs, 2500);
    }

    // Allow CLI simulator or fast verification header to customize tarpit cap without exceeding 2500ms
    const fastHeader = req.headers['x-canary-tarpit-ms'];
    if (typeof fastHeader === 'string' && !Number.isNaN(Number(fastHeader))) {
      delay = Math.max(0, Math.min(2500, Number(fastHeader)));
    }

    ctx.tarpitDurationMs = delay;
    if (delay > 0) {
      await new Promise((resolve) => setTimeout(resolve, delay));
    }

    next();
  } catch (err) {
    next(err);
  }
}

/**
 * Middleware 4: Persist intrusion to MongoDB, fire EventEmitter ('intrusion_detected'),
 * optionally trigger Gemini AI threat brief, and return convincing decoy HTTP response.
 */
export async function trapCaptureMiddleware(
  req: TrappedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const ctx = req.trapContext!;
    const isBlocked = ctx.firewallRule?.action === 'BLOCK';
    const attackVector = detectAttackVector(
      req.originalUrl,
      ctx.payload,
      ctx.headers,
      Boolean(ctx.canaryToken)
    );

    const now = new Date();
    const eventId = `EVT-${crypto.randomInt(10000, 99999)}`;

    const created = await IntrusionEvent.create({
      eventId,
      sourceIp: ctx.geo.ip,
      country: ctx.geo.country,
      countryCode: ctx.geo.countryCode,
      city: ctx.geo.city,
      asn: ctx.geo.asn,
      isp: ctx.geo.isp,
      lat: ctx.geo.lat,
      lng: ctx.geo.lng,
      method: req.method.toUpperCase(),
      path: req.path,
      queryParams: ctx.queryParams,
      headers: ctx.headers,
      payload: ctx.payload,
      userAgent: ctx.userAgent,
      attackVector,
      canaryTokenId: ctx.canaryToken?._id || null,
      decoyRouteId: ctx.decoyRoute?._id || null,
      tarpitDurationMs: ctx.tarpitDurationMs,
      status: isBlocked ? 'Contained' : 'New',
      blockedByFirewall: isBlocked,
      hourOfDay: now.getUTCHours(),
      timestamp: now,
    });

    if (ctx.decoyRoute) {
      await DecoyRoute.updateOne({ _id: ctx.decoyRoute._id }, { $inc: { hitCount: 1 } });
    }
    if (ctx.canaryToken) {
      await CanaryToken.updateOne(
        { _id: ctx.canaryToken._id },
        { $inc: { triggerCount: 1 }, $set: { lastTriggeredAt: now } }
      );
    }

    // Emit Node.js EventEmitter event -> picked up immediately by Socket.IO War-Room bridge
    const payload = toEventPayload(created);
    intrusionBus.emitIntrusion(payload);

    // Non-blocking background Gemini enrichment if a real GEMINI_API_KEY is available
    if (env.GEMINI_API_KEY && env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY') {
      analyzeIntrusionWithGemini(created)
        .then(async (analysis) => {
          const updated = await IntrusionEvent.findByIdAndUpdate(
            created._id,
            { $set: { aiAnalysis: analysis } },
            { new: true }
          );
          if (updated) {
            intrusionBus.emitAiBriefReady(toEventPayload(updated));
          }
        })
        .catch((err) => {
          console.warn('[CanaryTrap AI Background Enrichment skipped]', err?.message || err);
        });
    }

    if (isBlocked) {
      res.status(403).json({
        error: 'forbidden',
        message: 'Connection dropped by CanaryTrap Edge Firewall.',
        ruleId: ctx.firewallRule?._id,
      });
      return;
    }

    const statusCode = ctx.decoyRoute?.fakeStatusCode || 200;
    const rawBody =
      ctx.decoyRoute?.fakeResponseBody ||
      JSON.stringify({
        status: 'ok',
        requestId: crypto.randomUUID(),
        note: 'Resource queued for processing.',
      });

    res.setHeader('X-Powered-By', 'Apache/2.4.52 (Ubuntu)');
    try {
      const parsed = JSON.parse(rawBody);
      res.status(statusCode).json(parsed);
    } catch {
      res.status(statusCode).send(rawBody);
    }
  } catch (err) {
    next(err);
  }
}

export const honeypotMiddlewareChain = [
  firewallGateMiddleware,
  fingerprintMiddleware,
  tarpitStallMiddleware,
  trapCaptureMiddleware,
];
