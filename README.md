# PrivacyShield

**100% client-side, zero-egress PII detection, redaction, and pseudonymization workspace.**

Built with React, TypeScript, Vite, Tailwind CSS, and an isolated Web Worker engine. Paste raw logs, support tickets, or upload `.txt` / `.csv` datasets to detect, inspect, and sanitize sensitive Personally Identifiable Information (PII) entirely in browser memory—with zero uploads, zero persistence, and zero outbound network calls.

---

## Key Features

### 1. Six Validated PII Detectors
PrivacyShield detects six pattern-based entity categories using linear-time scanners, boundary checks, overlap resolution, and mathematical validation to filter false positives:

| Category | Pseudonym Prefix | Validation / Rules |
| :--- | :--- | :--- |
| **Email** | `EMAIL_01` | Structured local/domain token & boundary validation |
| **Phone** | `PHONE_01` | International/regional digit patterns + optional **Strict Phone Mode** |
| **IP Address** | `IP_01` | IPv4 & IPv6 detection with range validation |
| **Indian PAN** | `PAN_01` | 10-character PAN structural validation (`AAAAA9999A`) |
| **Indian Aadhaar** | `AADHAAR_01` | 12-digit **Verhoeff checksum** validation |
| **Credit Card** | `CARD_01` | Mandatory **Luhn (Mod-10)** checksum + optional known **IIN Issuer Prefix** (Visa, Mastercard, Amex, Discover, Diners, JCB, RuPay) |

> **Scope Note:** PrivacyShield detects pattern-based identifiers listed above and does **not** detect person names, physical street addresses, or dates of birth. Always review sanitized output before sharing.

---

### 2. Three Redaction Modes
- **Full Mask:** Replaces entities with `[REDACTED]` or optional typed tokens (`[REDACTED:EMAIL]`, `[REDACTED:CARD]`, etc.).
- **Partial Mask:** Preserves controlled context per category (e.g., `a***@example.com`, trailing 4 digits on phone/Aadhaar/card numbers, leading octets/hextets on IPs) while masking sensitive digits/characters.
- **Consistent Pseudonymization:** Replaces repeated occurrences of the same entity deterministically with namespaced placeholders (`EMAIL_01`, `CARD_01`, etc.) and provides a collapsible **Pseudonym Mapping Table** in volatile memory with values masked by default.

---

### 3. Document Processing & Workspace UI
- **Side-by-Side Diff & CSV Table View:** Compare Original Source vs. Sanitized Output with entity cross-highlighting on hover and keyboard navigation (`J` / `K` to step through detections, `Esc` to reset).
- **CSV-Aware Sanitization:** Uses Papa Parse to inspect and redact individual cells while preserving headers, row/column structure, quotes, and line endings, with optional **CSV Formula Injection Protection** (`=`, `+`, `-`, `@` prefix guard on export).
- **Safe File Ingestion:** Drag-and-drop `.txt` or `.csv` files with binary NUL-byte rejection, UTF-8 replacement character warnings, and configurable thresholds (defaults: **200 KB** virtual preview, **2 MB** large-file warning, **10 MB** hard limit).
- **Non-Blocking Web Worker:** Scanning and redaction execute off the main thread with segment progress updates, cancellation, and stale-response protection.

---

### 4. Audit & Telemetry (Aggregate Only)
- Live **Entity Breakdown** across all 6 categories.
- **Validation Precision Funnel** showing evaluated candidates, entities detected, entities redacted, entities retained (when category toggles are disabled), and validation decoys rejected.
- Genuine **Execution Telemetry** (scan latency, redaction latency, segment count) and volatile session history with aggregate-only JSON audit report export (`privacyshield-audit-report.json`).

---

## Privacy & Security Architecture

PrivacyShield enforces client-side isolation at multiple layers:

1. **Strict Content Security Policy (`index.html`, `public/_headers`, `vercel.json`):**
   - `connect-src 'none'` blocks runtime outbound network requests at the browser level.
   - `style-src 'self'`, `script-src 'self'`, `object-src 'none'`, `frame-src 'none'`, `base-uri 'none'`, `form-action 'none'`.
2. **Static AST Lint Bans (`eslint.config.js`):**
   - Prohibits `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `importScripts`, and `navigator.sendBeacon` across `src/`.
   - Prohibits `console.*` calls inside `src/engine/`, `src/worker/`, and `src/state/`.
3. **Volatile Memory Only:**
   - Original document text, raw PII, and reversible pseudonym mappings never touch `localStorage`, `sessionStorage`, `IndexedDB`, cookies, or exported audit reports.
4. **Automated Security Verification (`tests/unit/security.test.ts`):**
   - Audits built `dist/assets/*.js` bundles, verifies CSP/header directives, traps runtime `fetch`, and spies on `Storage.prototype.setItem` during full scan & pseudonymization flows.

---

## Tech Stack

- **Frontend:** React 18, TypeScript 5.7, Tailwind CSS v4, Lucide React
- **Build & Tooling:** Vite 6, ESLint 9 (`typescript-eslint`), Vitest, Testing Library
- **Parsing:** Papa Parse (client-side CSV parsing/reconstruction)

---

## Getting Started

### Prerequisites
- Node.js 20+ and npm

### Installation & Local Development
```bash
npm install
npm run dev
```
Open `http://localhost:5173/` in your browser.

### Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Vite development server |
| `npm run build` | Run TypeScript check (`tsc --noEmit`) and build static assets to `dist/` |
| `npm run preview` | Preview the production `dist/` bundle locally |
| `npm run lint` | Run ESLint with strict TypeScript & network-API security rules |
| `npm run typecheck` | Run TypeScript compiler typechecking |
| `npm run test` | Run all 14 Vitest test suites (unit, worker, security, perf, components) |
| `npm run test:coverage` | Run Vitest with v8 code coverage reporting |

---

## Project Structure

```text
PrivacyShield/
├── index.html                  # App entry & strict CSP meta policy
├── vercel.json                 # Vercel SPA rewrites & security headers
├── eslint.config.js            # Strict ESLint + network-API & console AST bans
├── public/_headers             # Host-level CSP & security header definitions
├── src/
│   ├── App.tsx                 # Shell, glass atmosphere, navigation & footer
│   ├── components/             # Workspace, DiffView, CsvTableView, Analytics, Settings, Modals
│   ├── engine/
│   │   ├── detectors/          # 6 linear-time PII detectors, boundaries & windowing
│   │   ├── validators/         # Luhn, Verhoeff, PAN structure & IIN issuer validators
│   │   ├── redactors/          # Full/partial maskers & volatile PseudonymStore
│   │   ├── csv.ts              # Papa Parse cell segmentation & formula-injection guard
│   │   ├── document.ts         # Text & CSV document parsing
│   │   ├── resolver.ts         # Deterministic overlap resolution
│   │   ├── scan.ts             # Orchestrated scanning & candidate rejection tracking
│   │   └── redact.ts           # Safe text reconstruction & mapping export
│   ├── worker/                 # Web Worker protocol, handler & main-thread client
│   ├── state/                  # React Context + reducer state & lifecycle management
│   ├── lib/                    # Audit report builder, export utilities, config & samples
│   └── styles/                 # Tailwind CSS v4 entry, glassmorphism & CSS variables
├── tests/
│   ├── components/             # App, Workspace & Analytics/Settings UI integration tests
│   └── unit/                   # Engine, worker, audit, performance & security suite tests
├── PrivacyShield-docs/         # PRD, Architecture, PII Engine, Security, Testing & UI specs
└── docs/PROMPT_LOG.md          # Development prompt log
```

---

## Deployment (Vercel)

The repository includes a preconfigured [`vercel.json`](vercel.json) for Vite static deployment with SPA rewrites and production security headers.

1. Import the repository on [Vercel](https://vercel.com/new) (Framework Preset: **Vite**), or deploy from the CLI:
   ```bash
   npx vercel --prod
   ```
2. Build Command: `npm run build` · Output Directory: `dist`

---

## Independent Verification

You can verify zero network egress yourself in the running app:
1. Open Browser DevTools (`F12`) → **Network** tab.
2. Clear the log (or toggle **Offline** mode).
3. Load a sample or upload a local `.txt`/`.csv` file, switch between **Full Mask**, **Partial Mask**, and **Pseudonymize**, and download the sanitized output—**zero outbound requests occur**.
