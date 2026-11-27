# PrivacyShield — Architecture

Companion to `PRD.md`, `PII_ENGINE.md`, `SECURITY.md`. Implements FR-01…FR-19, NFR-01…NFR-08.

---

## 1. Architectural Overview

PrivacyShield is a **static, client-only SPA**. There is no server component. All processing happens in a dedicated **Web Worker**; the React UI thread handles rendering and user interaction only.

```mermaid
flowchart LR
  U[User] -->|paste / drop / sample| UI[React UI - main thread]
  UI -->|SCAN_REQUEST| W[Web Worker]
  subgraph Worker
    H[handler] --> P[Parser: text lines / Papa Parse CSV]
    P --> D[Detectors x6]
    D --> V[Validators: Luhn, Verhoeff, structural]
    V --> R[Resolver: overlap + priority]
    R --> Z[Redactors: full / partial / pseudonym]
  end
  W -->|PROGRESS / SCAN_RESULT / REDACT_RESULT| UI
  UI -->|Blob URL| DL[Download]
  UI -.->|no network| X((Internet))
```

### Key decisions

| # | Decision | Rationale |
|---|---|---|
| A1 | Pure-TS **engine** with zero DOM/browser dependencies | Unit-testable in Node via Vitest; reusable in the worker |
| A2 | **One long-lived worker** holding the scanned document and entity list | Mode/toggle changes send only small `REDACT` messages, no re-transfer of text |
| A3 | **Detection and redaction are separate phases** | Mode switching is instant; no re-scan |
| A4 | **Segment-local detection** (line or CSV cell) | Keeps offsets simple, guarantees redactions never contain newlines, makes row-aligned diff trivial |
| A5 | UI renders user text only as **React text nodes** | Eliminates XSS vector |
| A6 | **No persistence** of content; only UI preferences in `localStorage` | Privacy (NFR-01) |
| A7 | Strict **CSP** + lint ban on network APIs | Enforce FR-14 mechanically |

---

## 2. Technology Stack

| Concern | Choice |
|---|---|
| UI | React 18+, TypeScript (strict) |
| Build | Vite (ES-module Web Worker bundling) |
| Styling | Tailwind CSS (v4 with the official Vite plugin; v3 + PostCSS is an acceptable alternative) |
| Icons | Lucide React |
| CSV | Papa Parse (runs inside the worker) |
| Tests | Vitest (+ jsdom and Testing Library for components) |
| Lint | ESLint + `typescript-eslint` with `no-restricted-globals` / `no-restricted-properties` for network APIs |
| Hosting | Any static host (Netlify, Vercel, Cloudflare Pages, GitHub Pages) |

State management: React `useReducer` + context. No Redux/Zustand needed.

---

## 3. Repository Layout

```
privacyshield/
├─ docs/
│  ├─ PRD.md  UI_UX.md  ARCHITECTURE.md  PII_ENGINE.md
│  ├─ SECURITY.md  TESTING.md  IMPLEMENTATION_PLAN.md
│  └─ PROMPT_LOG.md
├─ public/
│  └─ samples/ noisy-sample.txt  noisy-sample.csv
├─ src/
│  ├─ main.tsx
│  ├─ App.tsx
│  ├─ components/
│  │  ├─ Header.tsx  PrivacyBadge.tsx  AboutModal.tsx
│  │  ├─ InputPanel.tsx  FileDropzone.tsx  SampleLoader.tsx
│  │  ├─ ControlsBar.tsx  ModeSelector.tsx  EntityToggles.tsx
│  │  ├─ AuditBar.tsx  ExportBar.tsx
│  │  ├─ DiffView.tsx  DiffRow.tsx  HighlightedText.tsx  CsvTableView.tsx
│  │  ├─ MappingPanel.tsx  Toast.tsx
│  ├─ hooks/
│  │  ├─ useSanitizer.ts  useFileIngest.ts  useDebounce.ts  useJumpNav.ts
│  ├─ state/
│  │  ├─ types.ts  sanitizerReducer.ts  SanitizerContext.tsx
│  ├─ worker/
│  │  ├─ sanitizer.worker.ts   (thin entry: wires messages to handler)
│  │  ├─ handler.ts            (pure message handler; testable without a Worker)
│  │  ├─ protocol.ts           (message type definitions)
│  │  └─ workerClient.ts       (main-thread wrapper: request ids, cancel, timeouts)
│  ├─ engine/
│  │  ├─ index.ts              (scanDocument, redactDocument)
│  │  ├─ document.ts           (segment model, EOL detection, serialisation)
│  │  ├─ csv.ts                (Papa Parse parse/unparse wrappers)
│  │  ├─ config.ts             (defaults, limits, entity meta, priorities)
│  │  ├─ detectors/ email.ts phone.ts ip.ts pan.ts aadhaar.ts creditCard.ts
│  │  ├─ validators/ luhn.ts verhoeff.ts issuer.ts
│  │  ├─ resolver.ts           (overlap resolution)
│  │  └─ redactors/ full.ts partial.ts pseudonym.ts
│  ├─ lib/ download.ts clipboard.ts format.ts samples.ts
│  └─ styles/ index.css
├─ tests/
│  ├─ unit/ (engine, validators, redactors, resolver)
│  ├─ integration/ (document + csv + worker handler)
│  ├─ components/
│  └─ fixtures/ (positives, decoys, csv, large-file generator)
├─ index.html   (contains the production CSP meta tag)
├─ vite.config.ts  vitest.config.ts  tsconfig.json  eslint.config.js
├─ public/_headers   (CSP + security headers for Netlify/Cloudflare)
└─ package.json
```

---

## 4. Data Model

All offsets are **UTF-16 code-unit offsets within a segment**.

### 4.1 Segment and Document

| Field | Description |
|---|---|
| `Segment.id` | Stable integer index, unique per document |
| `Segment.text` | Segment content (a line, or a CSV cell) |
| `Segment.row` | Row index (line number for text; record index for CSV) |
| `Segment.col` | Column index (CSV only; `null` for text) |
| `Document.kind` | `"text"` or `"csv"` |
| `Document.segments` | Ordered list; row-major for CSV |
| `Document.eol` | Detected dominant line ending (`"\n"` or `"\r\n"`) |
| `Document.trailingNewline` | Whether the original ended with a newline |
| `Document.hadBom` | Whether a UTF-8 BOM was present (re-emitted on export) |
| `Document.csvMeta` | Delimiter, newline, row/column counts (CSV only) |

### 4.2 Entity

| Field | Description |
|---|---|
| `id` | Unique within a scan |
| `type` | `EMAIL` \| `PHONE` \| `IP_ADDRESS` \| `PAN` \| `AADHAAR` \| `CREDIT_CARD` |
| `segmentId`, `start`, `end` | Location (end exclusive) |
| `raw` | Original matched text (memory only) |
| `canonicalKey` | Normalised value used for pseudonym mapping |
| `confidence` | `HIGH` (checksum-validated), `MEDIUM` (strict structure), `LOW` (heuristic) |
| `validator` | `luhn`, `verhoeff`, `structure`, `heuristic` |
| `subtype` | e.g. `IPV4`/`IPV6`, card brand, phone region (informational) |

### 4.3 ScanResult

| Field | Description |
|---|---|
| `entities` | Resolved, non-overlapping, ordered entities |
| `counts` | Count per type and total |
| `rejected` | Candidates rejected by validation, per type and total |
| `durationMs` | Scan time |
| `segmentCount` | For progress/UI |

### 4.4 Options

| Option | Values / default |
|---|---|
| `mode` | `FULL` (default), `PARTIAL`, `PSEUDONYM` |
| `enabledTypes` | All six on by default |
| `labelledFullMask` | `false` |
| `requireIssuerPrefix` | `false` (cards; optional toggle in settings) |
| `strictPhone` | `false` |

### 4.5 RedactResult

| Field | Description |
|---|---|
| `rows` | Per-segment sanitized text plus replacement spans (start/end in sanitized text, entity id) for right-pane highlighting |
| `outputText` | Full serialised sanitized file content |
| `mapping` | Pseudonym mapping entries (placeholder, type, canonicalKey, occurrences) — empty unless mode is `PSEUDONYM`. Stored in volatile worker memory only; original values masked by default. Reversible mappings and plaintexts are strictly excluded from exported audit reports |
| `stats` | Replaced counts per type; kept (excluded) counts per type |

---

## 5. Worker Protocol

Messages are plain structured-cloneable objects with a `type` discriminator and a numeric `requestId`.

### Main → Worker

| Message | Payload | Behaviour |
|---|---|---|
| `SCAN_REQUEST` | `requestId`, `source` (`"text"`/`"csv"`), `content` (string), `fileName?`, `options` | Parse → segment → detect → validate → resolve. Stores document + entities in worker memory, replacing any previous. Replies `PROGRESS`… then `SCAN_RESULT`, then auto-runs a default redaction and replies `REDACT_RESULT` |
| `REDACT_REQUEST` | `requestId`, `options` (mode, enabledTypes, labelledFullMask) | Re-redacts the stored scan. Replies `REDACT_RESULT`. Error `NO_DOCUMENT` if nothing scanned |
| `CANCEL` | `requestId` | Marks the request cancelled; worker checks between chunks |
| `CLEAR` | — | Drops stored document, entities and mapping |

### Worker → Main

| Message | Payload |
|---|---|
| `PROGRESS` | `requestId`, `processed`, `total` (segments), emitted at most every ~100 ms |
| `SCAN_RESULT` | `requestId`, `entities` (for left-pane highlights), `counts`, `rejected`, `durationMs`, `document` summary (segment text for display) |
| `REDACT_RESULT` | `requestId`, `rows`, `outputText`, `mapping`, `stats`, `durationMs` |
| `ERROR` | `requestId`, `code` (`PARSE_ERROR`, `NO_DOCUMENT`, `TOO_LARGE`, `INTERNAL`), `message` |

### Rules
- The worker processes segments in **chunks** (e.g. 2,000 segments) and yields to the event loop between chunks so `CANCEL` can be handled.
- The client **ignores** any response whose `requestId` is not the latest of its kind (stale results).
- Starting a new scan automatically cancels the previous one.
- A **watchdog timer** in `workerClient` (e.g. 30 s without progress) terminates and recreates the worker and surfaces an `ERROR`.
- No message ever includes a URL, and the worker never calls network APIs (enforced by lint, see `SECURITY.md`).

---

## 6. Processing Pipeline

### 6.1 Scan
1. **Ingest:** strip BOM (remember it), detect EOL (`\r\n` vs `\n`), remember trailing newline.
2. **Segment:**
   - `text` → split into lines.
   - `csv` → Papa Parse with delimiter auto-detection, `header: false` (raw rows retained, header row is scanned like any other), `skipEmptyLines: false`. Each cell becomes a segment.
   - On fatal CSV parse failure, fall back to `text` mode and raise a non-blocking warning.
3. **Detect:** each enabled detector scans each segment → candidate spans (see `PII_ENGINE.md`).
4. **Validate:** apply checksum/structural validation; count rejections.
5. **Resolve:** merge candidates across detectors into non-overlapping entities (containment → priority → length → position).
6. **Emit** `SCAN_RESULT`.

Detection always runs for **all six types**; `enabledTypes` only affects redaction. This keeps toggling instant and lets the UI show counts for excluded types.

### 6.2 Redact
1. Iterate entities in document order, skipping disabled types.
2. Apply the chosen redactor per entity; pseudonym mapping assigned in first-appearance order.
3. Rebuild each segment's sanitized text and record replacement spans.
4. Serialise: text → join with the original EOL (+ trailing newline, + BOM if present); csv → Papa Parse `unparse` with original delimiter and newline.
5. Emit `REDACT_RESULT`.

### 6.3 Export
- Main thread builds a `Blob` from `outputText` (UTF-8, MIME `text/plain` or `text/csv`), creates an object URL, triggers an anchor download, then revokes the URL.
- Filename: `<name>.sanitized.<ext>` or `sanitized.txt`.

---

## 7. UI State Management

State shape (reducer):

| Key | Content |
|---|---|
| `status` | `idle` \| `loading` \| `scanning` \| `ready` \| `error` |
| `input` | `{ kind, text, fileName?, sizeBytes }` |
| `options` | See §4.4 |
| `scan` | Latest `ScanResult` (nullable) |
| `redaction` | Latest `RedactResult` (nullable) |
| `ui` | `{ theme, mappingOpen, activeMobileTab, toast }` |
| `error` | `{ code, message }` (nullable) |

Triggers:
- Input change (debounced 300 ms for typing; immediate for file/sample) → `SCAN_REQUEST`.
- Mode/toggle/option change → `REDACT_REQUEST` only.
- Clear → `CLEAR` + reducer reset.

---

## 8. Performance Design

- Segment-local detection keeps regex input short and avoids catastrophic backtracking.
- Candidate pre-filters: detectors first run a cheap character-class scan (e.g. "contains `@`", "contains ≥ 9 digits") before running heavier patterns.
- Large documents: chunked processing, progressive row rendering, `content-visibility: auto` rows.
- Memory: entity `raw` values are kept only for entities, not duplicated per redaction.
- Budgets: see `PRD.md` NFR-02/NFR-03 and measurement plan in `TESTING.md`.

---

## 9. Build and Deployment

- `vite build` produces static assets; the worker is emitted as a separate ES module chunk loaded from the same origin.
- Production CSP is applied via `<meta http-equiv>` in `index.html` **and** `public/_headers` (see `SECURITY.md`). Dev server uses a relaxed CSP only for HMR.
- No runtime CDN fetches: fonts are system fonts; icons bundled via Lucide React; no analytics.
- Scripts: `dev`, `build`, `preview`, `lint`, `typecheck`, `test`, `test:coverage`.
- Sample files in `public/samples/` are same-origin static assets fetched on demand (the only fetch the app performs, and only for those two fixed paths — covered by `connect-src 'self'`). Alternative: inline them in `lib/samples.ts` to remove even that fetch; **this inline approach is the default** so `connect-src` can be `'none'`.

---

## 10. Error Handling

| Error | Source | UX |
|---|---|---|
| Unsupported extension / size | `FileDropzone` | Inline message, no scan (rejection above configurable 10 MB cap; warning above 2 MB; read-only virtual viewer above 200 KB) |
| File read failure | `FileReader` | Error alert + retry |
| CSV parse failure | Worker | Fallback to text mode + warning toast |
| Worker crash / watchdog | `workerClient` | Recreate worker, show error with retry |
| Clipboard denied | Browser | Fallback copy method, then toast with manual instruction |
| Out-of-memory (very large input) | Browser | Caught as `INTERNAL`; suggest splitting the file |

---

## 11. Extensibility

- Adding a new entity type = one detector file + one `entityMeta` entry + one partial-mask rule + one pseudonym prefix + tests. No UI changes beyond the legend.
- Future: NER via an in-browser ONNX/WebAssembly model for names (out of scope for the hackathon, would run in the same worker).
