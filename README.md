# CanaryTrap — Live Honeypot & Deception-Based Intrusion Monitor

**Web Development 3 – Capstone Project**

CanaryTrap is a full-stack cybersecurity deception platform that deploys fake API endpoints ("decoys") and tripwire credentials ("canary tokens") to trap, fingerprint, tarpit, and analyze attackers in real time.

---

## A. Problem Statement

Modern web applications and APIs face continuous automated reconnaissance, SQL injection, credential stuffing, and secret-scraping attacks long before a human attacker manually inspects a target. Traditional perimeter firewalls and static log files only report blocked signatures after the fact, giving Security Operations Center (SOC) teams minimal visibility into *attacker intent*, *payload evolution*, and *compromised credential usage*.

**Target Users & Real-World Use Case:**
- **Security Analysts** monitoring production API perimeters who need high-signal alerts with zero false positives (legitimate users never interact with decoy routes or canary credentials).
- **SOC Leads (Administrators)** responsible for deploying deception infrastructure, enforcing perimeter IP blocklists, and governing team Role-Based Access Control (RBAC).

**Why CanaryTrap Is Needed:**
Unlike noisy passive logs, any interaction with a CanaryTrap decoy endpoint (`/api/v1/admin/export-db`, `/wp-login`, `/api/v1/secrets/env`) or canary credential (`AKIA_CANARY_...`) represents an immediate, high-confidence intrusion indicator. CanaryTrap stalls automated scanners via Express tarpit middleware, streams live geolocation telemetry over Socket.IO, aggregates attack patterns in MongoDB, and uses Gemini AI to classify MITRE ATT&CK techniques and draft firewall rules.

---

## B. Solution & Technology Stack

### Core Architecture & Course Concept Mapping

| Web Development 3 Concept | Implementation in CanaryTrap |
|---|---|
| **Node.js Runtime, Modules & Core Modules** | Modular ESM codebase utilizing built-in `events`, `crypto`, `http`, and `path` modules (`src/server/`). |
| **Process Object & CLI** | Interactive Node.js breach simulator (`cli/simulate-breach.ts`) reading `process.argv`, `process.env`, `process.pid`, and `process.exitCode` for live terminal demos. |
| **Express.js, MVC Architecture & REST APIs** | Strict separation into Models (`src/server/models/`), Controllers (`src/server/controllers/`), Services (`src/server/services/`), and Routers (`src/server/routes/`). |
| **Middleware Basics, Chaining & Error Handling** | 4-stage Express honeypot chain (`firewallGateMiddleware -> fingerprintMiddleware -> tarpitStallMiddleware -> trapCaptureMiddleware`) plus global `apiErrorHandler` & `asyncHandler`. |
| **MongoDB, Mongoose ODM, Validation & Indexing** | 5 Mongoose schemas (`User`, `DecoyRoute`, `CanaryToken`, `IntrusionEvent`, `FirewallRule`) with field validation, ObjectId references, and compound indexes. |
| **MongoDB Aggregation Pipeline** | Multi-stage `$facet` aggregation pipeline (`GET /api/intrusions/analytics/summary`) computing ASN/Country frequency, Top Decoy Endpoints, and 24-hour UTC Time-of-Day Heatmaps. |
| **dotenv & Environment Variables** | Centralized configuration in `src/server/config/env.ts` documented in `.env.example`. |
| **bcrypt, JWT (Access + Refresh Tokens) & RBAC** | `bcryptjs` password & refresh-token hashing, short-lived JWT Access Tokens (`15m`) in memory, rotating `HttpOnly` Refresh Tokens (`7d`), `authenticate` + `authorize('admin')` middleware. |
| **EventEmitter & Socket.IO (WebSockets)** | Node's `EventEmitter` (`intrusionBus`) fires `intrusion_detected`, `ai_brief_ready`, and `firewall_updated`, bridged to authenticated Socket.IO rooms (`soc-war-room`). |
| **Integrating AI Services** | Server-side `@google/genai` (`gemini-4-hydrogen`) structured JSON classification of raw HTTP payloads into MITRE ATT&CK tactics, severity scores (`1-10`), and `iptables` rules. |

### Technology Stack
- **Backend:** Node.js v22+, Express.js, Socket.IO, Mongoose ODM, MongoDB / `mongodb-memory-server`, JSON Web Tokens (`jsonwebtoken`), `bcryptjs`, `cookie-parser`, `dotenv`
- **AI Integration:** `@google/genai` (Gemini structured JSON threat intelligence)
- **Frontend:** React 19, TypeScript, Tailwind CSS v4, `socket.io-client`, Lucide Icons
- **Tooling:** Vite, `tsx`

---

## C. How to Run the Application

### 1. Prerequisites
- **Node.js** `v20+` (tested on `v22.23.5`)
- **npm** (or `bun`)
- **MongoDB** (optional: provide a MongoDB Atlas or local `MONGODB_URI`, or leave `MONGODB_URI` blank to automatically launch the embedded `MongoMemoryServer` for zero-config evaluation)
- **Gemini API Key** (for AI Threat Brief generation)

### 2. Clone the Repository
```bash
git clone <your-repository-url>
cd canarytrap
```

### 3. Install Dependencies
```bash
npm install
```

### 4. Configure Environment Variables
Copy `.env.example` to `.env` and fill in your values:
```bash
cp .env.example .env
```

Example `.env`:
```env
GEMINI_API_KEY="your-gemini-api-key"
APP_URL="http://localhost:3000"
MONGODB_URI=""
JWT_ACCESS_SECRET="replace-with-random-secret"
JWT_REFRESH_SECRET="replace-with-another-random-secret"
SOC_LEAD_PASSCODE=""
TARPIT_DELAY_MS=900
PORT=3000
```
*Note: If `MONGODB_URI` is left empty, CanaryTrap boots an embedded MongoDB instance automatically and seeds realistic decoy endpoints, canary tokens, and baseline telemetry.*

### 5. Run the Full-Stack Application
Development mode (Express + Socket.IO + Vite HMR middleware on port `3000`):
```bash
npm run dev
```

Production build & start:
```bash
npm run build
npm start
```

### 6. Run the CLI Breach Simulator (Live Viva Demo)
In a separate terminal while the server is running:
```bash
node cli/simulate-breach.js --vector=sqli
node cli/simulate-breach.js --vector=canary --ip=103.145.12.78
node cli/simulate-breach.js --vector=all --count=1
```

### 7. Application Access URLs
- **SOC War-Room Web App:** `http://localhost:3000`
- **Health Check Endpoint:** `http://localhost:3000/api/health`
- **Live Decoy Traps:** `http://localhost:3000/api/v1/admin/export-db`, `http://localhost:3000/wp-login`, `http://localhost:3000/api/v1/secrets/env`, `http://localhost:3000/phpmyadmin`

---

## D. Actors / User Roles

1. **SOC Lead (`admin`)**
   - Claimed once during initial workspace setup (`POST /api/auth/bootstrap-admin`) or promoted by another SOC Lead.
   - **Permissions:** Full War-Room monitoring, AI Threat Brief generation, CRUD on all Decoy Routes & Canary Tokens, exclusive authority to create/toggle/delete **Firewall Block Rules** (`/api/firewall`), purge intrusion logs, and manage operator **RBAC roles & account states** (`/api/admin/users`).

2. **Security Analyst (`analyst` — Tenant)**
   - Registers via `/api/auth/register` and authenticates with JWT Access + Refresh tokens.
   - **Permissions:** View live Socket.IO War-Room map, inspect captured HTTP headers/payloads, trigger Gemini AI MITRE ATT&CK briefs, update incident triage status, query MongoDB aggregation analytics, and deploy/manage their own Decoy Routes and Canary Tokens. Restricted from modifying global firewall blocklists or RBAC permissions.

3. **Attacker / External Probe (Unauthenticated Trap Interaction)**
   - Any external scanner, CLI simulator, or script hitting decoy endpoints (`/api/v1/admin/export-db`, `/wp-login`, `/api/v1/canary/:token`, etc.).
   - **Behavior:** No authentication required. Processed through the 4-stage Express honeypot middleware chain (firewall check, fingerprinting, tarpit stall, MongoDB + EventEmitter + Socket.IO capture) and returned a convincing decoy response.

---

## E. Actor-Wise API Documentation

### Actor 1: Attacker / External Probe (Unauthenticated Decoy Endpoints)

| Method | Endpoint | Purpose | Auth Required |
|---|---|---|---|
| `ALL` | `/api/v1/admin/export-db` | Fake database archive export trap | None (Trap) |
| `POST` | `/wp-login` | Fake WordPress login brute-force trap | None (Trap) |
| `GET` | `/api/v1/secrets/env` | Fake `.env` credential leak trap | None (Trap) |
| `ALL` | `/phpmyadmin` | Legacy DB admin portal scanner trap | None (Trap) |
| `ALL` | `/api/v1/users/dump` | Fake internal user dump API trap | None (Trap) |
| `ALL` | `/api/v1/canary/:token` | Canary credential tripwire endpoint | None (Trap) |

**Example Request (`POST /api/v1/admin/export-db`):**
```json
{
  "table": "users' UNION SELECT email, password_hash FROM users--",
  "format": "sql"
}
```

**Expected Response (`200 OK` after tarpit stall):**
```json
{
  "status": "preparing_archive",
  "tables": ["users", "payment_methods", "api_secrets"],
  "estimatedBytes": 48291044,
  "downloadToken": "ct_live_db_export_9921a"
}
```

---

### Actor 2: Authentication & Session Management (Public -> Authenticated)

| Method | Endpoint | Purpose | Auth Required |
|---|---|---|---|
| `GET` | `/api/auth/bootstrap-status` | Check if a SOC Lead exists | Public |
| `POST` | `/api/auth/bootstrap-admin` | One-time SOC Lead (Admin) claim | Public (locks once claimed) |
| `POST` | `/api/auth/register` | Register a Security Analyst account | Public |
| `POST` | `/api/auth/login` | Sign in & issue Access + Refresh JWTs | Public |
| `POST` | `/api/auth/refresh` | Rotate Refresh Token & issue new Access Token | Refresh Cookie or Body |
| `POST` | `/api/auth/logout` | Revoke Refresh Token & clear session | Optional / Cookie |
| `GET` | `/api/auth/me` | Fetch current authenticated operator profile | Bearer Access Token |

**Example Request (`POST /api/auth/register`):**
```json
{
  "name": "Riya Sharma",
  "email": "riya@canarytrap.local",
  "password": "StrongPassword!2026",
  "department": "Incident Response"
}
```

**Expected Response (`201 Created`):**
```json
{
  "success": true,
  "message": "Security Analyst registered successfully.",
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIs...",
    "refreshToken": "eyJhbGciOiJIUzI1NiIs...",
    "user": {
      "id": "674c...",
      "name": "Riya Sharma",
      "email": "riya@canarytrap.local",
      "role": "analyst",
      "department": "Incident Response"
    }
  }
}
```

---

### Actor 3: Security Analyst (`analyst` & `admin` via `Authorization: Bearer <token>`)

| Method | Endpoint | Purpose | Auth / RBAC |
|---|---|---|---|
| `GET` | `/api/intrusions` | List/filter/search captured intrusion events | `analyst`, `admin` |
| `GET` | `/api/intrusions/analytics/summary` | Run MongoDB `$facet` Aggregation Pipeline | `analyst`, `admin` |
| `GET` | `/api/intrusions/:id` | Inspect full headers, payload & populated refs | `analyst`, `admin` |
| `PATCH` | `/api/intrusions/:id/status` | Update incident status (`New`, `Investigating`, `Contained`, `False Positive`) | `analyst`, `admin` |
| `POST` | `/api/intrusions/:id/analyze` | Classify payload via Gemini AI into MITRE ATT&CK brief | `analyst`, `admin` |
| `GET` | `/api/decoys/routes` | List all deployed decoy routes | `analyst`, `admin` |
| `POST` | `/api/decoys/routes` | Deploy a new dynamic decoy endpoint | `analyst`, `admin` |
| `PATCH` | `/api/decoys/routes/:id` | Toggle/update decoy route (Creator or Admin) | Owner or `admin` |
| `DELETE` | `/api/decoys/routes/:id` | Delete decoy route (Creator or Admin) | Owner or `admin` |
| `GET` | `/api/decoys/tokens` | List all canary credentials | `analyst`, `admin` |
| `POST` | `/api/decoys/tokens` | Mint a new canary credential token | `analyst`, `admin` |
| `DELETE` | `/api/decoys/tokens/:id` | Revoke canary token (Creator or Admin) | Owner or `admin` |
| `GET` | `/api/firewall` | View active edge firewall rules | `analyst`, `admin` |

**Example Request (`POST /api/decoys/routes`):**
```json
{
  "path": "/api/v1/payroll/export",
  "method": "POST",
  "category": "Database Export",
  "description": "Fake payroll CSV export trap",
  "tarpitDelayMs": 1200,
  "fakeStatusCode": 200,
  "fakeResponseBody": "{\"status\":\"exporting\",\"records\":1420}"
}
```

**Expected Response (`201 Created`):**
```json
{
  "success": true,
  "message": "Decoy route deployed.",
  "data": {
    "_id": "674d...",
    "path": "/api/v1/payroll/export",
    "method": "POST",
    "category": "Database Export",
    "tarpitDelayMs": 1200,
    "isActive": true,
    "hitCount": 0
  }
}
```

**Example Response (`GET /api/intrusions/analytics/summary`):**
```json
{
  "success": true,
  "data": {
    "summary": {
      "totalIntrusions": 8,
      "uniqueAttackers": 8,
      "blockedCount": 1,
      "criticalCount": 3,
      "avgTarpitMs": 1050
    },
    "byAsnCountry": [
      { "countryCode": "DE", "country": "Germany", "asn": "AS205100", "isp": "F3 Netze Tor Exit Node", "hits": 1, "avgSeverity": 9 }
    ],
    "topEndpoints": [
      { "path": "/api/v1/admin/export-db", "hits": 2, "uniqueAttackers": 2, "avgTarpitMs": 1050 }
    ],
    "hourlyHeatmap": [ { "hour": 0, "hits": 0, "criticalHits": 0 } ],
    "vectorBreakdown": [ { "vector": "Credential Stuffing", "count": 2 } ]
  }
}
```

---

### Actor 4: SOC Lead (`admin` Role Required)

| Method | Endpoint | Purpose | Auth / RBAC |
|---|---|---|---|
| `POST` | `/api/firewall` | Create/enforce IP or CIDR firewall block rule | `admin` only |
| `PATCH` | `/api/firewall/:id/toggle` | Enable or disable a firewall rule | `admin` only |
| `DELETE` | `/api/firewall/:id` | Delete a firewall rule | `admin` only |
| `DELETE` | `/api/intrusions/:id` | Purge an intrusion log record | `admin` only |
| `GET` | `/api/admin/users` | List all SOC operators | `admin` only |
| `PATCH` | `/api/admin/users/:id` | Promote/demote role (`analyst` / `admin`) or suspend account | `admin` only |

**Example Request (`POST /api/firewall`):**
```json
{
  "ipOrCidr": "185.220.101.44",
  "action": "BLOCK",
  "reason": "UNION SQLi attempt against decoy export-db",
  "mitreTechniqueId": "T1190",
  "ruleSyntax": "iptables -A INPUT -s 185.220.101.44 -j DROP"
}
```

**Expected Response (`201 Created`):**
```json
{
  "success": true,
  "message": "Firewall rule deployed for 185.220.101.44.",
  "data": {
    "_id": "674e...",
    "ipOrCidr": "185.220.101.44",
    "action": "BLOCK",
    "source": "SOC Lead Manual",
    "isActive": true
  }
}
```
