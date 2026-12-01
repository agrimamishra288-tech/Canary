import type { Response } from 'express';
import { intrusionBus } from '../events/intrusionBus.ts';
import type { AuthenticatedRequest } from '../middleware/authMiddleware.ts';
import { AppError } from '../middleware/errorHandler.ts';
import { IntrusionEvent } from '../models/IntrusionEvent.ts';
import { analyzeIntrusionWithGemini } from '../services/aiThreatService.ts';

export async function listIntrusions(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { vector, status, search, limit = '50', page = '1' } = req.query;

  const filter: Record<string, unknown> = {};
  if (typeof vector === 'string' && vector !== 'All') {
    filter.attackVector = vector;
  }
  if (typeof status === 'string' && status !== 'All') {
    filter.status = status;
  }
  if (typeof search === 'string' && search.trim()) {
    const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    filter.$or = [
      { sourceIp: regex },
      { path: regex },
      { eventId: regex },
      { country: regex },
      { asn: regex },
      { payload: regex },
    ];
  }

  const limitNum = Math.min(100, Math.max(1, Number(limit) || 50));
  const pageNum = Math.max(1, Number(page) || 1);

  const [events, total] = await Promise.all([
    IntrusionEvent.find(filter)
      .sort({ timestamp: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    IntrusionEvent.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: {
      events,
      total,
      page: pageNum,
      totalPages: Math.ceil(total / limitNum),
    },
  });
}

export async function getIntrusionById(req: AuthenticatedRequest, res: Response): Promise<void> {
  const event = await IntrusionEvent.findById(req.params.id)
    .populate('decoyRouteId', 'path category')
    .populate('canaryTokenId', 'label tokenType tokenKey');

  if (!event) {
    throw new AppError('Intrusion event not found.', 404);
  }

  res.json({
    success: true,
    data: event,
  });
}

export async function updateIntrusionStatus(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { status } = req.body as { status?: string };
  const allowed = ['New', 'Investigating', 'Contained', 'False Positive'];

  if (typeof status !== 'string' || !allowed.includes(status)) {
    throw new AppError(`Status must be one of: ${allowed.join(', ')}`, 400);
  }

  const updated = await IntrusionEvent.findByIdAndUpdate(
    req.params.id,
    { $set: { status } },
    { new: true, runValidators: true }
  );

  if (!updated) {
    throw new AppError('Intrusion event not found.', 404);
  }

  res.json({
    success: true,
    data: updated,
  });
}

export async function analyzeIntrusion(req: AuthenticatedRequest, res: Response): Promise<void> {
  const event = await IntrusionEvent.findById(req.params.id);
  if (!event) {
    throw new AppError('Intrusion event not found.', 404);
  }

  const analysis = await analyzeIntrusionWithGemini(event);
  event.aiAnalysis = analysis;
  await event.save();

  intrusionBus.emitAiBriefReady({
    _id: event._id.toString(),
    eventId: event.eventId,
    sourceIp: event.sourceIp,
    country: event.country,
    countryCode: event.countryCode,
    city: event.city,
    asn: event.asn,
    isp: event.isp,
    lat: event.lat,
    lng: event.lng,
    method: event.method,
    path: event.path,
    attackVector: event.attackVector,
    payload: event.payload,
    userAgent: event.userAgent,
    tarpitDurationMs: event.tarpitDurationMs,
    blockedByFirewall: event.blockedByFirewall,
    status: event.status,
    hourOfDay: event.hourOfDay,
    timestamp: event.timestamp,
    aiAnalysis: analysis,
  });

  res.json({
    success: true,
    message: 'AI threat brief generated via Gemini.',
    data: event,
  });
}

export async function deleteIntrusion(req: AuthenticatedRequest, res: Response): Promise<void> {
  const deleted = await IntrusionEvent.findByIdAndDelete(req.params.id);
  if (!deleted) {
    throw new AppError('Intrusion event not found.', 404);
  }

  res.json({
    success: true,
    message: 'Intrusion event purged from MongoDB.',
  });
}

/**
 * MongoDB Aggregation Pipeline analytics:
 * 1) Attack frequency by ASN & Country
 * 2) Top targeted decoy endpoints
 * 3) 24-hour UTC time-of-day attack heatmap
 * 4) Attack vector distribution & summary KPIs
 */
export async function getAggregatedAnalytics(
  _req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const [facetResult] = await IntrusionEvent.aggregate([
    {
      $facet: {
        summary: [
          {
            $group: {
              _id: null,
              totalIntrusions: { $sum: 1 },
              uniqueIps: { $addToSet: '$sourceIp' },
              blockedCount: { $sum: { $cond: ['$blockedByFirewall', 1, 0] } },
              criticalCount: {
                $sum: {
                  $cond: [{ $gte: ['$aiAnalysis.severityScore', 8] }, 1, 0],
                },
              },
              avgTarpitMs: { $avg: '$tarpitDurationMs' },
            },
          },
          {
            $project: {
              _id: 0,
              totalIntrusions: 1,
              uniqueAttackers: { $size: '$uniqueIps' },
              blockedCount: 1,
              criticalCount: 1,
              avgTarpitMs: { $round: ['$avgTarpitMs', 0] },
            },
          },
        ],
        byAsnCountry: [
          {
            $group: {
              _id: {
                countryCode: '$countryCode',
                country: '$country',
                asn: '$asn',
                isp: '$isp',
              },
              hits: { $sum: 1 },
              avgSeverity: { $avg: '$aiAnalysis.severityScore' },
              lastSeen: { $max: '$timestamp' },
            },
          },
          { $sort: { hits: -1 } },
          { $limit: 8 },
          {
            $project: {
              _id: 0,
              countryCode: '$_id.countryCode',
              country: '$_id.country',
              asn: '$_id.asn',
              isp: '$_id.isp',
              hits: 1,
              avgSeverity: { $ifNull: [{ $round: ['$avgSeverity', 1] }, 0] },
              lastSeen: 1,
            },
          },
        ],
        topEndpoints: [
          {
            $group: {
              _id: '$path',
              hits: { $sum: 1 },
              uniqueIps: { $addToSet: '$sourceIp' },
              vectors: { $addToSet: '$attackVector' },
              avgTarpitMs: { $avg: '$tarpitDurationMs' },
            },
          },
          { $sort: { hits: -1 } },
          { $limit: 8 },
          {
            $project: {
              _id: 0,
              path: '$_id',
              hits: 1,
              uniqueAttackers: { $size: '$uniqueIps' },
              vectors: 1,
              avgTarpitMs: { $round: ['$avgTarpitMs', 0] },
            },
          },
        ],
        hourlyHeatmap: [
          {
            $group: {
              _id: '$hourOfDay',
              hits: { $sum: 1 },
              criticalHits: {
                $sum: {
                  $cond: [{ $gte: ['$aiAnalysis.severityScore', 8] }, 1, 0],
                },
              },
            },
          },
          { $sort: { _id: 1 } },
          {
            $project: {
              _id: 0,
              hour: '$_id',
              hits: 1,
              criticalHits: 1,
            },
          },
        ],
        vectorBreakdown: [
          {
            $group: {
              _id: '$attackVector',
              count: { $sum: 1 },
            },
          },
          { $sort: { count: -1 } },
          {
            $project: {
              _id: 0,
              vector: '$_id',
              count: 1,
            },
          },
        ],
      },
    },
  ]);

  // Normalize 24-hour array so every hour 0-23 appears on the heatmap
  const hourMap = new Map<number, { hour: number; hits: number; criticalHits: number }>();
  for (let h = 0; h < 24; h += 1) {
    hourMap.set(h, { hour: h, hits: 0, criticalHits: 0 });
  }
  for (const row of facetResult?.hourlyHeatmap || []) {
    hourMap.set(row.hour, row);
  }

  res.json({
    success: true,
    data: {
      summary: facetResult?.summary?.[0] || {
        totalIntrusions: 0,
        uniqueAttackers: 0,
        blockedCount: 0,
        criticalCount: 0,
        avgTarpitMs: 0,
      },
      byAsnCountry: facetResult?.byAsnCountry || [],
      topEndpoints: facetResult?.topEndpoints || [],
      hourlyHeatmap: Array.from(hourMap.values()),
      vectorBreakdown: facetResult?.vectorBreakdown || [],
    },
  });
}
