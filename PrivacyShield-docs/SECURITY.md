# PrivacyShield — Security & Privacy

Companion to `ARCHITECTURE.md` and `TESTING.md`. Implements FR-14 and NFR-01.

---

## 1. Security Goals

1. **No data egress:** user content, derived entities and pseudonym mappings never leave the browser.
2. **No persistence of content:** nothing sensitive is written to `localStorage`, `sessionStorage`, IndexedDB, cookies or caches.
3. **No code injection:** user content cannot execute as script or markup.
4. **Verifiable:** privacy claims can be checked by users and judges without trusting us.
5. **Honest scope:** the UI never over-claims what is detected or guaranteed.

---

## 2. Threat Model

### 2.1 Assets
- Raw input text/CSV and uploaded file contents.
- Detected entity values.
- Pseudonym mapping (links placeholders to real values).
- Sanitized output (lower sensitivity but may still contain undetected PII).

### 2.2 Adversaries and risks

| ID | Threat | Mitigation |
|---|---|---|
| T1 | App code (or a dependency) transmits data to a remote server | CSP `connect-src 'none'`; ESLint bans on network APIs; dependency minimisation; built-bundle scan test; offline manual test |
| T2 | Third-party scripts, fonts or trackers load at runtime | CSP `default-src 'self'`; no CDN, no analytics, system fonts only |
| T3 | XSS via crafted input (e.g. `<img onerror=…>` in pasted text or CSV) | Render user text only as React text nodes; ban `dangerouslySetInnerHTML`; CSP forbids inline script |
| T4 | Malicious dependency (supply chain) | Small dependency set, lockfile committed, exact versions, `npm audit` in CI, no postinstall scripts from unknown packages, packages ≥ 2 weeks old at pin time |
| T5 | ReDoS / CPU exhaustion via crafted input | Linear-time patterns, segment length cap and windowing, worker isolation, watchdog timer, 10 MB file cap |
| T6 | Memory exhaustion | 10 MB cap, chunked processing, memory released on Clear |
| T7 | Sensitive data lingering after use | No persistence; `CLEAR` drops worker state; blob URLs revoked after download; Clear button |
| T8 | Browser extensions or shared-device snooping | Out of scope; documented in About modal |
| T9 | Clipboard exposure | Copy only on explicit click; user-visible toast; no automatic clipboard writes |
| T10 | Re-identification through pseudonym mapping | Mapping volatile in-memory only; masked by default in UI; reversible mappings and original plaintexts are strictly excluded from exported audit logs and reports |
| T11 | Partial masking leaking information | Documented: last-4 and email domain are intentionally retained; user chooses the mode |
| T12 | CSV formula injection (`=cmd|…`) in downloaded CSV opened in a spreadsheet | Cells are not altered (fidelity). Documented limitation; optional **Could** feature: prefix formula-like cells with a single quote on export |
| T13 | Clickjacking | Host-level `X-Frame-Options`/`frame-ancestors` via `_headers` (the meta CSP cannot set `frame-ancestors`) |
| T14 | Service worker cache holding user data | No service worker holds content; if the PWA Could item ships, only static assets are cached |
| T15 | Console/log leakage | No `console.*` calls with user data; ESLint rule forbids logging inside `engine/`, `worker/`, `state/` |

### 2.3 Out of scope
Compromised devices, malicious browser extensions, OS-level memory forensics, and compliance certification.

---

## 3. Content Security Policy & Network Isolation Strategy

### 3.1 Limitations of CSP Alone
A Content Security Policy (`connect-src 'none'`) is a critical browser-level boundary, but **does not guarantee zero network egress on its own**:
- A `<meta http-equiv="Content-Security-Policy">` tag **cannot** set directives like `frame-ancestors` (which must be set via HTTP response headers).
- Meta CSP does not prevent pre-rendering, DNS pre-fetching (unless disabled via `X-DNS-Prefetch-Control`), top-level window navigations, or malicious browser extensions injecting scripts into the DOM.
- A runtime CSP does not catch supply-chain vulnerabilities at build time.

Therefore, PrivacyShield uses a **testable defense-in-depth isolation strategy** combining declarative headers, static AST verification, automated bundle scanning, and runtime test traps.

### 3.2 Visual Indicators vs. Verified Behaviour
- **Visual Indicators (UI Badges & Pulsing Dots):** The header `PrivacyBadge` ("Processed locally") is an informational UI cue for the user. It is **not** an enforcement mechanism.
- **Verified Behaviour:** The actual guarantee of local processing is enforced mechanically through the 5-layer isolation stack detailed below.

### 3.3 The 5-Layer Network Isolation Stack (Verification Scope & Limitations)

Each layer provides a specific, testable guarantee—**no single layer independently proves zero network egress**:

| Layer | What It Verifies | Explicit Limitations |
|---|---|---|
| **1. Declarative CSP & Headers** (`index.html`, `public/_headers`) | Instructs the browser kernel to block `fetch`, `XHR`, `WebSocket`, `EventSource`, `sendBeacon`, `object`, `frame`, and `form-action` at runtime. | `<meta>` CSP cannot enforce `frame-ancestors`; cannot block malicious browser extensions; does not prevent top-level link navigation or DNS prefetching without complementary headers. |
| **2. Static AST Lint Bans** (ESLint `no-restricted-globals` / `no-restricted-properties`) | Catches direct source-level references to `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `navigator.sendBeacon`, `importScripts`, and `new Image().src` in `src/`. | Does not inspect third-party pre-bundled code in `node_modules/` and cannot detect runtime string concatenation/reflection (e.g., `window['fe'+'tch']`). |
| **3. Production Bundle Scanner** (`dist/` Vitest check) | Scans the compiled production JS (`dist/**/*.js`) for banned network API identifiers against an audited allow-list. | **Does not independently prove zero egress:** minified/obfuscated third-party code or dynamically constructed property lookups could evade substring matching. Serves as a regression tripwire for unexpected bundle additions. |
| **4. Runtime Integration Test Traps** (Vitest) | Replaces `window.fetch`, `XMLHttpRequest`, and `WebSocket` with throwing assertion traps during engine/component test runs. | Covers only the code paths exercised by the automated test suite; does not cover unexecuted browser-specific edge cases. |
| **5. Verifiable Offline Operation** (Manual DevTools test) | Demonstrates that the entire app (with inlined `lib/samples.ts`) executes with 100% fidelity when the browser network is disconnected. | **Does not independently prove zero egress** when online (code could theoretically queue or check `navigator.onLine`); proves the app requires zero network connectivity to function. |

**Production policy (meta tag in `index.html` and `public/_headers`):**

| Directive | Value |
|---|---|
| `default-src` | `'self'` |
| `script-src` | `'self'` |
| `style-src` | `'self'` |
| `img-src` | `'self' data:` |
| `font-src` | `'self'` |
| `connect-src` | `'none'` |
| `worker-src` | `'self'` |
| `object-src` | `'none'` |
| `base-uri` | `'none'` |
| `form-action` | `'none'` |
| `frame-src` | `'none'` |

Notes:
- `connect-src 'none'` is possible because the sample data is **inlined** in the bundle (see `ARCHITECTURE.md §9`) — the app performs no `fetch` at all.
- Avoid inline `style` attributes so `style-src 'self'` suffices; dynamic colours use Tailwind classes/CSS variables. If a library requires it, use a nonce-free `style-src-attr` exception only after review.
- `blob:` is **not** added to `script-src`/`worker-src`; the worker is a normal same-origin module file. Blob URLs are only used for downloads (anchor navigation, not subject to `connect-src`).
- Extra headers in `_headers`: `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY` (or `frame-ancestors 'none'`), `Permissions-Policy` disabling camera, microphone, geolocation, and `Cross-Origin-Opener-Policy: same-origin`.
- Development uses a relaxed CSP (HMR websocket); the **production build is what is tested**.

---

## 4. Network Egress Controls

1. **Lint:** `no-restricted-globals` / `no-restricted-properties` forbid `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `navigator.sendBeacon`, `importScripts` (outside the build tooling), and `new Image().src` patterns in `src/`.
2. **Test:** a Vitest static test greps `dist/` for those identifiers (excluding known library false positives, reviewed and allow-listed) and fails the build if new ones appear.
3. **Manual verification (documented in About modal and README):**
   - Open DevTools → Network, clear log, perform a full flow → no requests.
   - Switch DevTools to **Offline**, reload from cache, repeat → everything works.
4. **No third-party origins** appear in `index.html`.

---

## 5. Data Handling

| Data | Where it lives | Lifetime |
|---|---|---|
| Raw input | React state (main thread) + worker memory | Until Clear, new input, or tab close |
| Entities | Worker memory; summary in React state | Same |
| Pseudonym mapping | Worker memory; `MappingPanel` | Same; recomputed per redaction |
| Sanitized output | Worker memory; React state | Same |
| UI preferences (theme, last mode) | `localStorage` | Persistent; contains **no** document data |
| Download blob | Browser memory | Revoked immediately after click handling |

- No `localStorage`/`sessionStorage`/IndexedDB writes outside the single preferences module; a unit test asserts that storage writes only use the whitelisted keys.
- No cookies. No URL parameters or hash fragments carry user content.
- Entity `raw` values are never included in error messages or logs.
- **Audit Export Security:** Exported audit logs and reports contain strictly aggregate metrics (counts per type, rejected counts, durations, configuration flags). Reversible mappings, token-to-plaintext tables, and original sensitive values are never included in exported files.

### 5.1 Pseudonym Mapping Lifecycle (Volatile Memory Only)
1. **Generation:** Created strictly in volatile Web Worker heap during `redactDocument` when `mode === 'PSEUDONYM'`.
2. **UI Transfer & Masking:** Sent to the main thread (`RedactResult.mapping`) in React state. `MappingPanel` renders original values masked (`••••••••`) by default.
3. **In-Memory Reveal:** Clicking "Reveal" toggles an ephemeral local React state `Set<string>` of revealed placeholder IDs. No data is written to `localStorage`, `sessionStorage`, `IndexedDB`, or DOM attributes outside the rendered text node.
4. **Destruction / Clearing:** The mapping and all revealed states are immediately dropped when:
   - User clicks **Clear all** (dispatches `CLEAR` to worker + resets React reducer).
   - User switches away from `PSEUDONYM` mode (worker returns `mapping: []`).
   - User loads or pastes a new document (overwrites worker and reducer state).
   - Browser tab or window closes.

---

## 6. Input Validation and Hardening

- **File type:** accept by extension (`.txt`, `.csv`) and MIME (`text/plain`, `text/csv`, `application/vnd.ms-excel` for CSV on Windows); reject everything else. Extension/MIME are advisory — content is always treated as text.
- **Size:** hard cap 10 MB, checked before reading; paste input also capped at 10 MB of characters.
- **Encoding:** read as UTF-8; if the U+FFFD replacement character exceeds 1 % of characters, show an encoding warning.
- **Binary sniffing:** if the first 8 KB contains NUL bytes, reject with "This doesn't look like a text file."
- **CSV:** Papa Parse errors are caught and degrade to text mode.
- **Rendering:** highlights are produced by slicing strings by offsets; there is no HTML string building.
- **Regex safety:** patterns reviewed for backtracking risk; fuzz tests with long repeated-character lines (see `TESTING.md`) must finish within budget.

---

## 7. Supply Chain

- Dependencies (runtime): `react`, `react-dom`, `papaparse`, `lucide-react`. Everything else is dev-only.
- Commit the lockfile; install with `npm ci`.
- Review each new dependency for network capability and size.
- CI step: `npm audit --omit=dev` and a license check.
- Pin versions at least two weeks old to reduce exposure to freshly compromised releases.

---

## 8. Privacy Statements Shown to Users

**About modal (summary):**
- "Everything runs in your browser. Your text and files are never uploaded."
- "How to check: open DevTools → Network, or go offline, and use the app."
- "Nothing is saved after you close the tab."
- "PrivacyShield detects emails, phone numbers, IP addresses, PAN, Aadhaar and card numbers. It does not detect names, addresses, dates of birth or other free-form identifiers. Always review the output."
- "Partial masks and pseudonym tables intentionally keep some information — don't share the mapping table."

---

## 9. Residual Risks

| Risk | Status |
|---|---|
| Undetected PII (names, addresses, unusual formats) | Accepted; clearly disclosed |
| Version strings detected as IPs; order IDs detected as phones | Accepted; confidence shown; entity toggles available |
| Partial mask or pseudonym patterns enabling inference | Accepted; user choice |
| CSV formula injection in exported files | Accepted for MVP; mitigation planned as Could |
| Browser-level compromise | Out of scope |

---

## 10. Security Checklist (pre-demo / pre-release)

- [ ] Production build served with CSP headers; browser console shows no CSP violations.
- [ ] Network tab empty during a full flow.
- [ ] Offline mode flow passes.
- [ ] Lint network-ban rules pass; `dist/` scan test passes.
- [ ] `npm audit --omit=dev` clean (or reviewed).
- [ ] XSS fixtures (`<script>`, `<img onerror>`, `javascript:` strings in text and CSV) render as plain text.
- [ ] ReDoS fixtures complete within budget.
- [ ] `localStorage` contains only preference keys after a session containing PII.
- [ ] Clear all empties results and mapping.
- [ ] README and About modal statements match actual behaviour.
