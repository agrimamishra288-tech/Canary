export interface GeoIntel {
  ip: string;
  country: string;
  countryCode: string;
  city: string;
  asn: string;
  isp: string;
  lat: number;
  lng: number;
}

const KNOWN_THREAT_ORIGINS: Array<{
  prefix: string;
  country: string;
  countryCode: string;
  city: string;
  asn: string;
  isp: string;
  lat: number;
  lng: number;
}> = [
  {
    prefix: '185.220.',
    country: 'Germany',
    countryCode: 'DE',
    city: 'Frankfurt',
    asn: 'AS205100',
    isp: 'F3 Netze Tor Exit Node',
    lat: 50.1109,
    lng: 8.6821,
  },
  {
    prefix: '45.155.',
    country: 'Russia',
    countryCode: 'RU',
    city: 'Moscow',
    asn: 'AS49877',
    isp: 'Stark Industries Solutions',
    lat: 55.7558,
    lng: 37.6173,
  },
  {
    prefix: '103.145.',
    country: 'Singapore',
    countryCode: 'SG',
    city: 'Singapore',
    asn: 'AS138915',
    isp: 'CloudEdge Asia Transit',
    lat: 1.3521,
    lng: 103.8198,
  },
  {
    prefix: '198.51.',
    country: 'United States',
    countryCode: 'US',
    city: 'Ashburn',
    asn: 'AS14618',
    isp: 'Amazon EC2 East',
    lat: 39.0438,
    lng: -77.4874,
  },
  {
    prefix: '91.132.',
    country: 'Netherlands',
    countryCode: 'NL',
    city: 'Amsterdam',
    asn: 'AS49981',
    isp: 'WorldStream Hosting',
    lat: 52.3676,
    lng: 4.9041,
  },
  {
    prefix: '118.25.',
    country: 'China',
    countryCode: 'CN',
    city: 'Shanghai',
    asn: 'AS45090',
    isp: 'Tencent Cloud Computing',
    lat: 31.2304,
    lng: 121.4737,
  },
  {
    prefix: '177.54.',
    country: 'Brazil',
    countryCode: 'BR',
    city: 'São Paulo',
    asn: 'AS262589',
    isp: 'Latam Fiber Backbone',
    lat: -23.5505,
    lng: -46.6333,
  },
  {
    prefix: '41.202.',
    country: 'Nigeria',
    countryCode: 'NG',
    city: 'Lagos',
    asn: 'AS36873',
    isp: 'WestAfrica Transit',
    lat: 6.5244,
    lng: 3.3792,
  },
  {
    prefix: '193.142.',
    country: 'Romania',
    countryCode: 'RO',
    city: 'Bucharest',
    asn: 'AS9009',
    isp: 'M247 Europe SRL',
    lat: 44.4268,
    lng: 26.1025,
  },
  {
    prefix: '211.23.',
    country: 'South Korea',
    countryCode: 'KR',
    city: 'Seoul',
    asn: 'AS4766',
    isp: 'Korea Telecom Corp',
    lat: 37.5665,
    lng: 126.978,
  },
];

export function resolveIpGeoIntel(rawIp: string): GeoIntel {
  const ip = (rawIp || '127.0.0.1').split(',')[0].trim().replace(/^::ffff:/, '');

  const matched = KNOWN_THREAT_ORIGINS.find((entry) => ip.startsWith(entry.prefix));
  if (matched) {
    return { ip, ...matched };
  }

  if (
    ip === '127.0.0.1' ||
    ip === '::1' ||
    ip.startsWith('10.') ||
    ip.startsWith('192.168.') ||
    ip.startsWith('172.')
  ) {
    return {
      ip,
      country: 'United States',
      countryCode: 'US',
      city: 'Local Lab Probe',
      asn: 'AS64512',
      isp: 'Internal Loopback / Viva Terminal',
      lat: 37.7749,
      lng: -122.4194,
    };
  }

  // Deterministic hash-based geolocation for arbitrary external IPs
  let hash = 0;
  for (let i = 0; i < ip.length; i += 1) {
    hash = (hash * 31 + ip.charCodeAt(i)) >>> 0;
  }
  const bucket = KNOWN_THREAT_ORIGINS[hash % KNOWN_THREAT_ORIGINS.length];
  return {
    ip,
    ...bucket,
  };
}

export function detectAttackVector(
  path: string,
  payload: string,
  headers: Record<string, string>,
  hasCanaryMatch: boolean
):
  | 'SQLi'
  | 'XSS'
  | 'Credential Stuffing'
  | 'Path Traversal'
  | 'Canary Token Leak'
  | 'Reconnaissance'
  | 'Command Injection'
  | 'Unknown' {
  if (hasCanaryMatch) return 'Canary Token Leak';

  const combined = `${path} ${payload} ${JSON.stringify(headers)}`.toLowerCase();

  if (
    /(\bunion\b|\bselect\b.*\bfrom\b|\bor\s+1\s*=\s*1\b|'\s*or\s*'|--|;\s*drop\s+table|sleep\(|benchmark\()/i.test(
      combined
    )
  ) {
    return 'SQLi';
  }
  if (/(<script|onerror=|onload=|javascript:|alert\(|document\.cookie)/i.test(combined)) {
    return 'XSS';
  }
  if (/(\.\.\/|\.\.\\|\/etc\/passwd|\/proc\/self|\.env|wp-config)/i.test(combined)) {
    return 'Path Traversal';
  }
  if (/(;\s*cat\b|\|\s*bash\b|\bwhoami\b|\bcurl\s+http|\bwget\b|`.*`|\$\(.*\))/i.test(combined)) {
    return 'Command Injection';
  }
  if (/(wp-login|password|passwd|login|signin|admin|token|secret|auth)/i.test(combined)) {
    return 'Credential Stuffing';
  }
  if (/(export-db|dump|phpmyadmin|swagger|graphql|actuator|backup)/i.test(combined)) {
    return 'Reconnaissance';
  }
  return 'Unknown';
}
