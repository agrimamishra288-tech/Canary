import { EventEmitter } from 'events';

export interface IntrusionEventPayload {
  _id: string;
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
  attackVector: string;
  payload: string;
  userAgent: string;
  tarpitDurationMs: number;
  blockedByFirewall: boolean;
  status: string;
  hourOfDay: number;
  timestamp: string | Date;
  aiAnalysis?: {
    mitreTactic?: string;
    mitreTechniqueId?: string;
    mitreTechniqueName?: string;
    severityScore?: number;
    severityLabel?: string;
    summary?: string;
    recommendedAction?: string;
    suggestedFirewallRule?: string;
    analyzedAt?: string | Date;
    modelUsed?: string;
  };
}

class CanaryIntrusionBus extends EventEmitter {
  emitIntrusion(event: IntrusionEventPayload): void {
    this.emit('intrusion_detected', event);
  }

  emitAiBriefReady(event: IntrusionEventPayload): void {
    this.emit('ai_brief_ready', event);
  }

  emitFirewallUpdated(rule: unknown): void {
    this.emit('firewall_updated', rule);
  }
}

export const intrusionBus = new CanaryIntrusionBus();
intrusionBus.setMaxListeners(50);
