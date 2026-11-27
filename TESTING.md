# PrivacyShield — Testing Strategy

Companion to `PRD.md`, `PII_ENGINE.md`, `SECURITY.md`. Framework: **Vitest** (Node environment for engine, jsdom + Testing Library for components).

---

## 1. Goals

1. Prove every mandatory requirement (FR-01…FR-14, FR-16, FR-20) with at least one automated or scripted check.
2. Guarantee **zero false positives on the decoy set** and **zero false negatives on the positive set**.
3. Guard privacy: no network egress, no content persistence.
4. Keep the engine ≥ **90 % line coverage** (NFR-07) and **≥ 85 % branch coverage**.

---

## 2. Test Pyramid

| Layer | Scope | Environment |
|---|---|---|
| Unit | Validators, detectors, redactors, resolver, document/EOL handling | Node |
| Integration | `scanDocument` → `redactDocument` end-to-end; CSV round trip; worker `handler` with simulated messages | Node |
| Component | `ModeSelector`, `EntityToggles`, `FileDropzone`, `DiffView`, `AuditBar`, `MappingPanel` | jsdom |
| Static / security | Network-API lint, `dist/` scan, storage-key whitelist, XSS rendering | Node + lint |
| Performance | Synthetic 1 MB / 10 MB generators, ReDoS fuzz | Node (timed) |
| Manual / exploratory | Browsers, offline, accessibility, demo script | Browser |

The worker entry file is a thin shim; real behaviour lives in `worker/handler.ts` so it is tested without a `Worker` instance.

---

## 3. Unit Test Matrix

### 3.1 Validators

| Target | Cases |
|---|---|
| **Luhn** | Valid: `4111111111111111`, `5555555555554444`, `378282246310005`, `6011111111111117`. Invalid: `4111111111111112`, off-by-one on each valid card, empty string, non-digit input |
| **Verhoeff** | Valid: `234567890124`, `498765432102`, `312345678909`. Invalid: `234567890125`, each valid number with any single digit changed, and an adjacent-digit transposition |
| **Issuer** | Each brand's prefix/length boundaries (e.g. Mastercard `2221`/`2720`, `2220`/`2721` rejected; Amex length 15 only) |

### 3.2 Detectors (positives and decoys)

| Entity | Must detect | Must NOT detect |
|---|---|---|
| EMAIL | `jane.doe@example.com`, `a+tag@sub.domain.co.in`, `UPPER@EXAMPLE.COM`, email inside angle brackets/quotes | `icon@2x.png`, `a..b@x.com`, `@x.com`, `user@`, `user@domain`, `user@-bad.com` |
| PHONE | `+91 98765 43210`, `098765-43210`, `9876543210`, `+1 (415) 555-0132`, `415-555-0132`, `+44 20 7946 0958` | `0000000000`, `1234567` (too short), `5876543210` (Indian, first digit 5, no prefix/separators), digits adjacent to other digits |
| IP | `192.168.1.10`, `10.0.0.255`, `8.8.8.8`, `2001:db8::1`, `::1`, `fe80::1ff:fe23:4567:890a` | `999.1.1.1`, `256.0.0.1`, `192.168.01.1`, `1.2.3.4.5`, `std::vector`, `aa:bb:cc:dd:ee:ff` (MAC), `12:30:45` |
| PAN | `ABCPE1234F`, lower-case `abcpe1234f` (LOW confidence) | `ABCXE1234F` (bad holder letter), `ABCPE12345`, `ABCPE1234FG` (extra letter), `1ABCPE1234F` |
| AADHAAR | `2345 6789 0124`, `4987-6543-2102`, `312345678909` | `2345 6789 0125` (checksum), `1234 5678 9012` (starts with 1), `+234567890124`, `2345 6789-0124` (mixed separators), 13-digit run containing a valid one |
| CARD | `4111 1111 1111 1111`, `4111-1111-1111-1111`, `5555555555554444`, `3782 822463 10005`, `6011 1111 1111 1117` | `4111 1111 1111 1112` (Luhn), random 16-digit strings failing Luhn, `0000 0000 0000 0000`, a Luhn-valid number with unknown issuer when optional `requireIssuerPrefix` is enabled |

### 3.3 Resolver
- Card containing a phone-shaped substring → only `CREDIT_CARD` returned.
- Email whose local part contains a 12-digit Aadhaar-valid number → only `EMAIL`.
- `+919876543210` → `PHONE` (the `+` rule prevents Aadhaar/card).
- Contiguous 12-digit `91…` Verhoeff-valid number → `AADHAAR` (documented ambiguity).
- Output is sorted and non-overlapping (property check across random combinations).

### 3.4 Redactors

| Mode | Assertions |
|---|---|
| FULL | Every entity becomes `[REDACTED]`; with `labelledFullMask` becomes `[REDACTED:TYPE]`; text between entities is byte-identical |
| PARTIAL | Exact outputs for every row of the `PII_ENGINE.md §11.2` table; separators preserved; last-4 retained; short email local parts; IPv6 compressed forms |
| PSEUDONYM | Same canonical value → same placeholder (`Alice@Example.com` ≡ `alice@example.com` → `EMAIL_01`; `+91 98765 43210` ≡ `9876543210` → `PHONE_01`); different values → different placeholders; first-appearance numbering; padding rollover at 100 (`EMAIL_100`); per-type counters independent; deterministic across runs; toggling type off/on gives identical numbering; placeholders are not re-detected on a second scan |

### 3.5 Document / CSV
- LF vs CRLF preserved; trailing newline preserved; BOM preserved.
- CSV: comma, semicolon, tab, pipe delimiters; quoted cells with embedded commas/newlines; ragged rows; empty cells; header row scanned; round trip with no PII yields equal parsed data (quoting normalisation is the only allowed difference).
- Malformed CSV falls back to text mode with a warning flag.

---

## 4. Integration Tests

1. **Sample text end-to-end:** scan the built-in sample; assert counts equal the manifest in §5.
2. **Mode switching:** one scan, three `REDACT_REQUEST`s; assert no re-scan occurred (scan counter unchanged) and outputs match golden files.
3. **Worker handler protocol:** simulate `SCAN_REQUEST` → expect `PROGRESS*`, `SCAN_RESULT`, `REDACT_RESULT`; `REDACT_REQUEST` before any scan → `ERROR NO_DOCUMENT`; `CANCEL` stops a long scan; stale `requestId` responses ignored by `workerClient`; `CLEAR` empties state.
4. **Download content:** `outputText` equals the concatenated right-pane rows; filename rules (`x.sanitized.csv`, `sanitized.txt`).
5. **Idempotency:** scanning the sanitized output of FULL/PSEUDONYM yields zero entities of the six types (PARTIAL may retain partial structure but must yield zero validated entities).

---

## 5. Sample Manifest (golden)

The built-in text sample (`lib/samples.ts`) is a noisy support-ticket + server-log mix. The test suite asserts the following manifest; if the sample changes, update both.

| Type | Expected detected | Expected rejected (decoys) | Notes |
|---|---|---|---|
| EMAIL | 5 occurrences / 3 unique | 1 (`icon@2x.png`) | Includes `Alice@Example.com` and `alice@example.com` as the same user |
| PHONE | 4 occurrences / 3 unique | 0 | Includes `+91 98765 43210` and `9876543210` as the same number |
| IP_ADDRESS | 3 (two IPv4 + one IPv6) | 1 (`999.1.1.1`) | Contains `v1.2.3.4`-style version string — **intentionally detected** and documented as a limitation |
| PAN | 2 | 1 (`ABCXE1234F`) | |
| AADHAAR | 3 | 2 (checksum fail, starts-with-1) | Uses `2345 6789 0124`, `4987 6543 2102`, `3123 4567 8909` as valid |
| CREDIT_CARD | 4 | 3 (Luhn-fail ×2, unknown-issuer ×1) | Visa, Mastercard, Amex, one repeated card |

> The exact numbers above are the contract between the sample file and the tests. When the sample is authored (Implementation Plan phase P4), run the scan once, review each detection by hand, then freeze the manifest.

Sample also includes pure noise: timestamps, order numbers, ticket IDs, UUIDs, hex hashes, a MAC address, a US-style date, and a paragraph of ordinary prose — none should be flagged.

A CSV sample (~20 rows) contains columns `name, email, phone, aadhaar, pan, card, ip, notes`, with repeated customers across rows to demonstrate pseudonym consistency.

---

## 6. Component Tests (jsdom + Testing Library)

| Component | Checks |
|---|---|
| `FileDropzone` | Accepts `.txt`/`.csv`; rejects `.pdf`; rejects > 10 MB; shows warning at > 2 MB |
| `ModeSelector` | Radio semantics, keyboard arrows, calls handler with mode |
| `EntityToggles` | `aria-pressed`, counts displayed, toggling calls handler |
| `AuditBar` | Totals, per-type counts, rejected counter, `aria-live` announcement |
| `DiffView` | Row alignment (same row count both sides), highlights present, no HTML injection |
| `HighlightedText` | `<script>` / `<img onerror>` strings appear as text; no elements created from content |
| `ExportBar` | Download invoked with correct filename and MIME; Copy fallback path |
| `MappingPanel` | Hidden values masked until reveal; warning text present; not rendered outside PSEUDONYM mode |
| `App` | Empty state; "Load sample" → highlights appear; "Clear all" resets everything |

Download is tested by stubbing `URL.createObjectURL` / anchor click and asserting the blob content.

---

## 7. Security and Privacy Tests

| Test | Method |
|---|---|
| No network APIs in source | ESLint rules fail on `fetch`, `XMLHttpRequest`, `WebSocket`, `sendBeacon` in `src/` |
| No network APIs in bundle | Vitest test greps `dist/**/*.js` for banned identifiers against a reviewed allow-list |
| CSP present | Test parses `index.html` and asserts required directives, including `connect-src 'none'` |
| Storage whitelist | Spy on `Storage.prototype.setItem`; run a full flow with PII; assert only preference keys written |
| No logging of data | Lint rule + grep for `console.` in `engine/`, `worker/`, `state/` |
| XSS fixtures | Text and CSV containing script/HTML payloads render as literal text |
| Clear | After Clear: reducer state reset, worker state empty (`NO_DOCUMENT` on redact) |

---

## 8. Performance and Robustness Tests

| Test | Input | Budget |
|---|---|---|
| Scan + redact 1 MB mixed text | Generator with PII density ~1 per 200 chars | < 500 ms |
| Scan + redact 10 MB | Same generator | < 5 s |
| Mode switch on 1 MB | `REDACT_REQUEST` only | < 150 ms |
| ReDoS fuzz | Lines of 100 k `a`, `1`, `@`, `.`, `-`, `:` repeated, and alternations like `1 1 1 1 …` | Each < 1 s |
| Long single line (1 MB, no newline) | Windowed scanning | < 2 s, entities at window edges still found |
| 200 k-cell CSV | | < 5 s |
| Memory sanity | Repeated scan/clear ×20 | No unbounded growth (manual heap snapshot) |

Budgets assume a mid-range laptop; CI thresholds are set at 2× to avoid flakiness, and the stricter numbers are checked manually before the demo.

---

## 9. Manual QA Checklist

**Functional**
- [ ] Paste text → highlights within ~0.5 s.
- [ ] Drag/drop `.txt` and `.csv`; picker works; `.pdf` rejected.
- [ ] Load sample (text and CSV) works with one click.
- [ ] All three modes produce expected output; switching is instant.
- [ ] Entity toggles change output; counts stay visible.
- [ ] Download file opens correctly (Notepad / Excel / `cat`); content equals right pane.
- [ ] Copy works; Clear all resets everything.

**Privacy**
- [ ] DevTools Network empty during use.
- [ ] Offline mode: full flow works after reload.
- [ ] `localStorage` has only preference keys.

**Compatibility**
- [ ] Chrome, Edge, Firefox (latest two) and Safari 16.4+.
- [ ] Desktop, tablet and phone widths (diff tabs on < 640 px).

**Accessibility**
- [ ] Keyboard-only flow completes the entire demo.
- [ ] Screen reader announces counts and mode changes.
- [ ] Axe (or Lighthouse) shows no critical issues; contrast verified in light and dark themes.
- [ ] Reduced-motion setting respected.

---

## 10. Requirements Traceability

| Requirement | Verified by |
|---|---|
| FR-01 Paste | Component `App`; manual |
| FR-02 Upload | `FileDropzone` tests; CSV/TXT integration; manual |
| FR-03 Sample loader | `App` test; golden manifest |
| FR-04 Detection | §3.2; manifest |
| FR-05 Luhn | §3.1, §3.2 CARD decoys |
| FR-06 Verhoeff/PAN | §3.1, §3.2 AADHAAR/PAN |
| FR-07 Classify/highlight | `HighlightedText`, `DiffView` tests |
| FR-08 Full | §3.4 FULL |
| FR-09 Partial | §3.4 PARTIAL |
| FR-10 Pseudonym | §3.4 PSEUDONYM |
| FR-11 Diff | `DiffView`; integration §4.4 |
| FR-12 Counts | `AuditBar`; manifest |
| FR-13 Download | `ExportBar`; integration §4.4; manual |
| FR-14 Local-only | §7; manual |
| FR-15 Toggles | `EntityToggles`; redactor tests |
| FR-16 CSV | §3.5; CSV sample integration |
| FR-17 Copy | `ExportBar` |
| FR-18 Mapping | `MappingPanel` |
| FR-19 Clear | `App`; §7 |
| FR-20 Prompt log | Release checklist (file exists, has entries for each phase) |
| NFR-02/03 | §8 |
| NFR-04 | §9 accessibility |
| NFR-07 | Coverage thresholds in Vitest config |
| NFR-08 | Idempotency + determinism tests |

---

## 11. CI / Commands

- `npm run lint` · `npm run typecheck` · `npm run test` · `npm run test:coverage` · `npm run build` followed by the `dist/` scan test.
- Coverage thresholds configured in `vitest.config.ts`: engine lines ≥ 90 %, branches ≥ 85 %; global ≥ 75 %.
- A pre-demo script runs the full chain against the **production preview build** (`npm run preview`).

---

## 12. Demo Script (3 minutes)

1. Open the app; point to the "Processed locally" badge.
2. Click **Load sample** → highlights across six types; read the counts.
3. Point out the rejected counter: "Random 16-digit and invalid Aadhaar numbers are not flagged — Luhn and Verhoeff."
4. Switch **Full → Partial → Pseudonymize**; show `EMAIL_01` repeating for both email casings and the mapping panel.
5. Toggle off IP addresses; show they remain in the output.
6. Click **Download**; open the file.
7. Switch DevTools to **Offline**, repeat step 2 to prove local processing.
8. Load the **CSV sample**; show the table diff and pseudonym consistency across rows.
