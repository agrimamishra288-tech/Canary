import { GoogleGenAI, Type } from '@google/genai';
import { env } from '../config/env.ts';
import type { IAiAnalysis, IIntrusionEvent } from '../models/IntrusionEvent.ts';

function getGeminiClient(): GoogleGenAI {
  if (!env.GEMINI_API_KEY || env.GEMINI_API_KEY === 'MY_GEMINI_API_KEY') {
    const err = new Error(
      'GEMINI_API_KEY is not configured. Add a valid Gemini API key in Settings > Secrets to generate AI threat briefs.'
    ) as Error & { statusCode?: number };
    err.statusCode = 503;
    throw err;
  }

  return new GoogleGenAI({
    apiKey: env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export async function analyzeIntrusionWithGemini(event: IIntrusionEvent): Promise<IAiAnalysis> {
  const ai = getGeminiClient();
  const modelName = 'gemini-4-hydrogen';

  const prompt = `You are a senior SOC Threat Intelligence Analyst inspecting a live honeypot trap capture.
Analyze the HTTP intrusion telemetry below and return a structured MITRE ATT&CK assessment and an actionable firewall/WAF rule.

Telemetry:
- Event ID: ${event.eventId}
- Source IP: ${event.sourceIp} (${event.city}, ${event.country} / ${event.asn} - ${event.isp})
- Target Decoy Endpoint: ${event.method} ${event.path}
- Detected Vector: ${event.attackVector}
- User-Agent: ${event.userAgent}
- Query Params: ${JSON.stringify(event.queryParams || {})}
- Raw Payload: ${event.payload || '(empty body)'}

Provide:
1. mitreTactic (e.g., "Initial Access", "Credential Access", "Discovery", "Execution")
2. mitreTechniqueId (e.g., "T1190", "T1110", "T1059", "T1552", "T1083")
3. mitreTechniqueName (exact MITRE technique name)
4. severityScore (integer 1 to 10)
5. severityLabel ("Critical" | "High" | "Medium" | "Low")
6. summary (2 concise sentences explaining the attacker's intent and payload behavior)
7. recommendedAction (1 concrete containment action for the SOC analyst)
8. suggestedFirewallRule (exact single-line iptables or nginx WAF deny rule for IP ${event.sourceIp} or payload signature)`;

  const response = await ai.models.generateContent({
    model: modelName,
    contents: prompt,
    config: {
      systemInstruction:
        'You are a precision cybersecurity threat intelligence engine. Classify captured honeypot HTTP payloads accurately using MITRE ATT&CK and output strict JSON.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          mitreTactic: { type: Type.STRING },
          mitreTechniqueId: { type: Type.STRING },
          mitreTechniqueName: { type: Type.STRING },
          severityScore: { type: Type.INTEGER },
          severityLabel: { type: Type.STRING },
          summary: { type: Type.STRING },
          recommendedAction: { type: Type.STRING },
          suggestedFirewallRule: { type: Type.STRING },
        },
        required: [
          'mitreTactic',
          'mitreTechniqueId',
          'mitreTechniqueName',
          'severityScore',
          'severityLabel',
          'summary',
          'recommendedAction',
          'suggestedFirewallRule',
        ],
      },
    },
  });

  const rawText = (response.text ?? '{}').trim();
  const parsed = JSON.parse(rawText);

  const validSeverities = ['Critical', 'High', 'Medium', 'Low'] as const;
  const normalizedLabel = validSeverities.includes(parsed.severityLabel)
    ? parsed.severityLabel
    : parsed.severityScore >= 9
      ? 'Critical'
      : parsed.severityScore >= 7
        ? 'High'
        : parsed.severityScore >= 4
          ? 'Medium'
          : 'Low';

  return {
    mitreTactic: String(parsed.mitreTactic || 'Initial Access'),
    mitreTechniqueId: String(parsed.mitreTechniqueId || 'T1190'),
    mitreTechniqueName: String(parsed.mitreTechniqueName || 'Exploit Public-Facing Application'),
    severityScore: Math.min(10, Math.max(1, Number(parsed.severityScore) || 7)),
    severityLabel: normalizedLabel,
    summary: String(parsed.summary || 'Suspicious probe intercepted on deception endpoint.'),
    recommendedAction: String(
      parsed.recommendedAction || `Block ${event.sourceIp} at perimeter WAF and rotate exposed canary secrets.`
    ),
    suggestedFirewallRule: String(
      parsed.suggestedFirewallRule || `iptables -A INPUT -s ${event.sourceIp} -j DROP`
    ),
    analyzedAt: new Date(),
    modelUsed: modelName,
  };
}
