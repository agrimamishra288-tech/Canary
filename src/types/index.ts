export type UserRole = 'analyst' | 'admin';

export interface OperatorUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  department: string;
  isActive?: boolean;
  lastLoginAt?: string;
}

export interface AiAnalysis {
  mitreTactic?: string;
  mitreTechniqueId?: string;
  mitreTechniqueName?: string;
  severityScore?: number;
  severityLabel?: 'Critical' | 'High' | 'Medium' | 'Low';
  summary?: string;
  recommendedAction?: string;
  suggestedFirewallRule?: string;
  analyzedAt?: string;
  modelUsed?: string;
}

export interface IntrusionEventItem {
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
  queryParams?: Record<string, string>;
  headers?: Record<string, string>;
  payload: string;
  userAgent: string;
  attackVector: string;
  tarpitDurationMs: number;
  status: 'New' | 'Investigating' | 'Contained' | 'False Positive';
  blockedByFirewall: boolean;
  aiAnalysis?: AiAnalysis;
  hourOfDay: number;
  timestamp: string;
}

export interface DecoyRouteItem {
  _id: string;
  path: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'ANY';
  category: 'Auth Trap' | 'Database Export' | 'Config Leak' | 'Admin Portal' | 'Canary API';
  description: string;
  tarpitDelayMs: number;
  fakeStatusCode: number;
  fakeResponseBody: string;
  isActive: boolean;
  hitCount: number;
  createdBy?: { _id: string; name: string; email: string; role: UserRole };
  createdAt: string;
}

export interface CanaryTokenItem {
  _id: string;
  label: string;
  tokenKey: string;
  tokenType: 'AWS Key' | 'Database DSN' | 'Bearer JWT' | 'Webhook Secret' | 'API Key';
  placementHint: string;
  isActive: boolean;
  triggerCount: number;
  lastTriggeredAt?: string;
  createdBy?: { _id: string; name: string; email: string; role: UserRole };
  createdAt: string;
}

export interface FirewallRuleItem {
  _id: string;
  ipOrCidr: string;
  action: 'BLOCK' | 'TARPIT_MAX';
  reason: string;
  mitreTechniqueId?: string;
  ruleSyntax: string;
  source: 'AI Auto-Generated' | 'SOC Lead Manual';
  isActive: boolean;
  hitCount: number;
  createdBy?: { _id: string; name: string; email: string; role: UserRole };
  createdAt: string;
}

export interface AggregatedAnalytics {
  summary: {
    totalIntrusions: number;
    uniqueAttackers: number;
    blockedCount: number;
    criticalCount: number;
    avgTarpitMs: number;
  };
  byAsnCountry: Array<{
    countryCode: string;
    country: string;
    asn: string;
    isp: string;
    hits: number;
    avgSeverity: number;
    lastSeen: string;
  }>;
  topEndpoints: Array<{
    path: string;
    hits: number;
    uniqueAttackers: number;
    vectors: string[];
    avgTarpitMs: number;
  }>;
  hourlyHeatmap: Array<{
    hour: number;
    hits: number;
    criticalHits: number;
  }>;
  vectorBreakdown: Array<{
    vector: string;
    count: number;
  }>;
}
