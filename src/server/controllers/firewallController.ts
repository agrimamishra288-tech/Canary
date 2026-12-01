import type { Response } from 'express';
import { intrusionBus } from '../events/intrusionBus.ts';
import type { AuthenticatedRequest } from '../middleware/authMiddleware.ts';
import { AppError } from '../middleware/errorHandler.ts';
import { FirewallRule } from '../models/FirewallRule.ts';
import { IntrusionEvent } from '../models/IntrusionEvent.ts';

export async function listFirewallRules(_req: AuthenticatedRequest, res: Response): Promise<void> {
  const rules = await FirewallRule.find()
    .populate('createdBy', 'name email role')
    .sort({ isActive: -1, createdAt: -1 });

  res.json({
    success: true,
    data: rules,
  });
}

export async function createFirewallRule(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { ipOrCidr, action, reason, mitreTechniqueId, ruleSyntax, source, relatedIntrusionId } =
    req.body as {
      ipOrCidr?: string;
      action?: 'BLOCK' | 'TARPIT_MAX';
      reason?: string;
      mitreTechniqueId?: string;
      ruleSyntax?: string;
      source?: 'AI Auto-Generated' | 'SOC Lead Manual';
      relatedIntrusionId?: string;
    };

  if (typeof ipOrCidr !== 'string' || !ipOrCidr.trim()) {
    throw new AppError('IP address or CIDR is required.', 400);
  }
  if (typeof reason !== 'string' || !reason.trim()) {
    throw new AppError('Reason is required.', 400);
  }

  const cleanIp = ipOrCidr.trim();
  const rule = await FirewallRule.findOneAndUpdate(
    { ipOrCidr: cleanIp },
    {
      $set: {
        ipOrCidr: cleanIp,
        action: action || 'BLOCK',
        reason: reason.trim(),
        mitreTechniqueId: mitreTechniqueId?.trim(),
        ruleSyntax:
          typeof ruleSyntax === 'string' && ruleSyntax.trim()
            ? ruleSyntax.trim()
            : `iptables -A INPUT -s ${cleanIp} -j DROP`,
        source: source || 'SOC Lead Manual',
        isActive: true,
        relatedIntrusionId: relatedIntrusionId || null,
        createdBy: req.user?.id,
      },
    },
    { upsert: true, new: true, runValidators: true }
  );

  await IntrusionEvent.updateMany(
    { sourceIp: cleanIp },
    { $set: { blockedByFirewall: true, status: 'Contained' } }
  );

  intrusionBus.emitFirewallUpdated(rule);

  res.status(201).json({
    success: true,
    message: `Firewall rule deployed for ${cleanIp}.`,
    data: rule,
  });
}

export async function toggleFirewallRule(req: AuthenticatedRequest, res: Response): Promise<void> {
  const rule = await FirewallRule.findById(req.params.id);
  if (!rule) {
    throw new AppError('Firewall rule not found.', 404);
  }

  rule.isActive = !rule.isActive;
  await rule.save();

  intrusionBus.emitFirewallUpdated(rule);

  res.json({
    success: true,
    data: rule,
  });
}

export async function deleteFirewallRule(req: AuthenticatedRequest, res: Response): Promise<void> {
  const rule = await FirewallRule.findByIdAndDelete(req.params.id);
  if (!rule) {
    throw new AppError('Firewall rule not found.', 404);
  }

  intrusionBus.emitFirewallUpdated({ deletedId: req.params.id });

  res.json({
    success: true,
    message: 'Firewall rule removed.',
  });
}
