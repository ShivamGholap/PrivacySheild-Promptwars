# PrivacyShield — Product Requirements Document (PRD)

**Version:** 1.0 · **Status:** Hackathon build spec · **Owner:** PrivacyShield team

---

## 1. Overview

PrivacyShield is a **browser-only data sanitization tool**. Users paste raw text or upload a `.txt` / `.csv` file. The app detects, classifies, highlights and redacts sensitive Personally Identifiable Information (PII). **No data ever leaves the browser** — there is no backend, no API call, no analytics, no telemetry.

### 1.1 Problem
Organizations and individuals routinely share text logs, resumes, support tickets and clinical notes that contain PII. Sharing these creates privacy and compliance risk (GDPR, India's DPDP Act, HIPAA, PCI-DSS). Existing redaction tools are usually cloud-based, which defeats the purpose: the user must first upload the sensitive data to a third party.

### 1.2 Solution
A static single-page web app that runs a deterministic, validated detection engine inside a Web Worker. It shows a live side-by-side diff of original vs sanitized content, audit counts per entity type, and a one-click download of the sanitized file.

### 1.3 Product principles
1. **Local-first, provably.** Privacy is the product. Every design decision is checked against "could this send data off-device?"
2. **Precision over noise.** Validation (Luhn, Verhoeff, structural checks) is used so that random digits are not flagged.
3. **Transparent.** The user sees exactly what was found, why, and what it was replaced with.
4. **Honest about limits.** The tool detects six pattern-based PII types. It does **not** detect names, addresses or free-form identifiers, and says so in the UI.
5. **Fast demo.** A first-time visitor reaches a meaningful result in one click.

---

## 2. Goals and Non-Goals

### 2.1 Goals
- Detect emails, phone numbers, IP addresses, Indian PAN, Indian Aadhaar and credit card numbers.
- Eliminate false positives on random digit strings via Luhn (cards) and Verhoeff (Aadhaar).
- Offer three redaction modes: Full Mask, Partial Mask, Consistent Pseudonymization.
- Provide a live side-by-side diff with entity counts and one-click download.
- Keep the UI responsive on files up to 10 MB by running the engine in a Web Worker.
- Ship a 1-click sample "noisy text" loader and a prompt log.

### 2.2 Non-Goals (explicitly out of scope)
- Named-entity recognition (person names, organisations, street addresses, dates of birth).
- OCR or image / PDF / DOCX / XLSX input.
- Any server, account system, cloud sync, or sharing link.
- Re-identification / "un-redact" of pseudonymized output.
- Cryptographic anonymisation guarantees or compliance certification.
- Cross-line detection (an entity split across two lines is not detected).

---

## 3. Target Users and Personas

| Persona | Context | Need |
|---|---|---|
| **Support Engineer (Asha)** | Pastes ticket threads into an issue tracker or shares with a vendor | Quickly strip emails, phones, card numbers before sharing |
| **Data Analyst (Rohan)** | Gets a CSV export with customer data for a model prototype | Pseudonymize IDs consistently so joins and counts still work |
| **Compliance Officer (Meera)** | Reviews documents for an audit | Needs counts and proof that nothing was uploaded |
| **Job Seeker / HR (Kiran)** | Shares resumes publicly or between teams | Redact phone, email, PAN/Aadhaar from resumes |
| **Clinician / Admin (Dr. Iyer)** | Shares de-identified notes for research | Partial masks for verification, strong local-only guarantee |

---

## 4. User Stories

1. As a user, I can **paste text** into a box and immediately see PII highlighted.
2. As a user, I can **upload a .txt or .csv** by drag-and-drop or file picker.
3. As a first-time visitor, I can click **"Load sample"** and see every feature working on realistic noisy data.
4. As a user, I can **choose a redaction mode** and see the output update live.
5. As a user, I can **see counts per entity type** and how many candidates were rejected by validation.
6. As a user, I can **turn off specific entity types** (e.g. keep IP addresses).
7. As a user, I can **download** the sanitized file in one click, in the same format I provided.
8. As a user, I can **copy** the sanitized text to the clipboard.
9. As a data analyst, I can use **pseudonymization** so that the same email always becomes the same placeholder.
10. As a compliance officer, I can **verify** that nothing leaves the browser (documented offline test, visible local-processing badge).
11. As a user, I can **clear everything** with one click.

---

## 5. Functional Requirements

Priority: **M** = Must (mandatory per problem statement or core), **S** = Should, **C** = Could.

| ID | Requirement | Priority |
|---|---|---|
| FR-01 | Accept raw text pasted into a text area. Re-scan automatically after a 300 ms debounce on edit. | M |
| FR-02 | Accept `.txt` and `.csv` upload via drag-and-drop and file picker. Configurable hard cap 10 MB (reject); warning above 2 MB; virtual-viewer read-only mode above 200 KB to prevent DOM reflow lag. Reject other extensions with a clear message. | M |
| FR-03 | One-click **Load sample** button that loads a built-in noisy text sample (and a CSV sample via a secondary menu item) containing valid PII, near-miss decoys and general noise. | M |
| FR-04 | Detect **emails, phone numbers, IP addresses (IPv4 + IPv6), Indian PAN, Indian Aadhaar, credit card numbers**. See `PII_ENGINE.md`. | M |
| FR-05 | **Luhn validation** for credit card candidates (mandatory); failing candidates are not flagged and are counted as "rejected by validation". Known issuer-prefix validation is optional (configurable in settings, disabled by default). | M |
| FR-06 | **Verhoeff checksum** for Aadhaar (plus first-digit and format rules) and **structural validation** for PAN (4th-character holder-type check). | M |
| FR-07 | Classify each detection by type and highlight with a distinct colour + icon + text label (never colour alone). | M |
| FR-08 | **Full Mask** mode: replace each entity with a fixed block `[REDACTED]` (optional setting adds type label, `[REDACTED:EMAIL]`). | M |
| FR-09 | **Partial Mask** mode: keep limited context per type (e.g. `XXXX-XXXX-XXXX-1234`). Rules in `PII_ENGINE.md`. | M |
| FR-10 | **Consistent Pseudonymization**: identical canonical values map to the identical entity-namespaced placeholder (`EMAIL_01`, `PHONE_01`, `IP_01`, `PAN_01`, `AADHAAR_01`, `CARD_01`) throughout the document. | M |
| FR-11 | Live **side-by-side diff** view (original left, sanitized right), row-aligned, with highlights on both sides. | M |
| FR-12 | Live **entity detection counts**: total and per type, plus rejected-by-validation count and processing time. | M |
| FR-13 | **1-click download** of the sanitized file, preserving format (`.txt` or `.csv`), encoding (UTF-8) and line endings. | M |
| FR-14 | **All processing local.** No network requests carrying user data; enforced by CSP, lint rules and tests. See `SECURITY.md`. | M |
| FR-15 | Per-type toggles to include / exclude entity types from redaction. | S |
| FR-16 | **CSV structure preserved:** parsed with Papa Parse, scanned cell-by-cell, re-serialised with the original delimiter; shown as a table in the diff view. | M |
| FR-17 | Copy sanitized output to clipboard. | S |
| FR-18 | Pseudonym **mapping panel** (session-only, in-memory only, collapsible). Original values masked by default. Reversible mappings and original plaintexts are strictly excluded from exported audit logs. | S |
| FR-19 | **Clear all** resets input, results, mapping and file state. | S |
| FR-20 | **Prompt log** (`docs/PROMPT_LOG.md`) kept for every AI-assisted step and linked from the README. | M |
| FR-21 | Light/dark theme toggle. | C |
| FR-22 | PWA / installable offline shell. | C |
| FR-23 | "Strict phone mode" setting (requires prefix, separators or keyword context). | C |

---

## 6. Non-Functional Requirements

| ID | Requirement | Target |
|---|---|---|
| NFR-01 | **Privacy:** zero network egress of user data; no persistence of document content or mappings (only non-sensitive UI preferences in `localStorage`). | Verified by test + manual offline check |
| NFR-02 | **Performance:** 1 MB text scanned and redacted in < 500 ms; 10 MB in < 5 s on a mid-range laptop. Switching redaction mode (no re-scan) < 150 ms for 1 MB. | Measured in `TESTING.md` |
| NFR-03 | **Responsiveness:** all heavy work in a Web Worker; no main-thread task > 50 ms during scan. | Chrome Performance panel |
| NFR-04 | **Accessibility:** WCAG 2.1 AA; keyboard operable; screen-reader labels; colour never the only signal. | Axe check + manual |
| NFR-05 | **Browser support:** latest two versions of Chrome, Edge, Firefox; Safari 16.4+. | Manual matrix |
| NFR-06 | **Offline:** after first load the app works with the network disabled. | Manual test |
| NFR-07 | **Maintainability:** engine is pure TypeScript with no DOM dependency; ≥ 90 % line coverage on `src/engine`. | Vitest coverage |
| NFR-08 | **Determinism:** same input + same options produce byte-identical output. | Unit tests |

---

## 7. Detection Scope Summary

| Entity | Validation | Example (fake) |
|---|---|---|
| `EMAIL` | Structural + domain/TLD sanity | `jane.doe@example.com` |
| `PHONE` | Indian mobile, E.164 international, North American formats; digit-count bounds | `+91 98765 43210` |
| `IP_ADDRESS` | IPv4 octet range; IPv6 structural parse | `192.168.1.10`, `2001:db8::1` |
| `PAN` | 5 letters + 4 digits + 1 letter; valid holder-type letter | `ABCPE1234F` |
| `AADHAAR` | 12 digits, first digit 2–9, **Verhoeff** | `2345 6789 0124` |
| `CREDIT_CARD` | 13–19 digits, **Luhn**, known issuer prefix | `4111 1111 1111 1111` |

Full rules are in `PII_ENGINE.md`.

---

## 8. Acceptance Criteria (high level)

1. Loading the sample shows highlights for all six entity types and counts that match the documented sample manifest in `TESTING.md`.
2. A 16-digit string that fails Luhn is **not** highlighted; the "rejected" counter increments.
3. A 12-digit number that fails Verhoeff is **not** highlighted as Aadhaar.
4. In Pseudonymization mode, `Alice@Example.com` and `alice@example.com` both become the same `EMAIL_nn`.
5. Switching modes updates the right pane without re-uploading and without a full re-scan.
6. Downloading produces a `.txt` or `.csv` identical to the right pane content (CSV: same rows/columns).
7. With the network disabled (DevTools "Offline") every feature still works.
8. The browser DevTools Network tab shows no requests after the initial asset load, regardless of user actions.

---

## 9. Success Metrics (hackathon)

- Judges can complete the full flow (sample → mode switch → download) in **under 30 seconds**.
- Zero false positives on the documented decoy set; zero false negatives on the documented positive set.
- Live demo works offline.
- Test suite green; coverage ≥ 90 % on the engine.

---

## 10. Deliverables

1. Working web app (static build, deployable to any static host).
2. 1-click sample noisy text loader (`.txt` and `.csv`).
3. Side-by-side diff view with live counts.
4. Downloadable sanitized output.
5. `docs/PROMPT_LOG.md` — the prompt log.
6. This documentation set (`PRD`, `UI_UX`, `ARCHITECTURE`, `PII_ENGINE`, `SECURITY`, `TESTING`, `IMPLEMENTATION_PLAN`).

---

## 11. Assumptions and Constraints

- Stack: React, TypeScript, Vite, Tailwind CSS, Lucide React, Web Workers, Papa Parse, Vitest.
- Input is UTF-8 text. Other encodings may display incorrectly; a notice is shown if the replacement character appears frequently.
- Detection is **segment-local** (a line for text, a cell for CSV).
- Users are responsible for reviewing output; PrivacyShield is an aid, not a compliance guarantee.

---

## 12. Risks

| Risk | Impact | Mitigation |
|---|---|---|
| False positives on numeric IDs (phones vs order IDs) | Reduced trust | Boundary rules, digit-count limits, confidence levels shown in tooltip, optional strict phone mode |
| False negatives (unusual formats) | Missed PII | Wide format coverage; clear "limits" statement in UI |
| Large file freezes UI | Bad demo | Web Worker, row-level `content-visibility`, 10 MB cap |
| Users believe tool detects names | Compliance risk | Persistent "What PrivacyShield does not detect" notice |
| Regex catastrophic backtracking | Hang | Linear-time patterns, per-segment length cap, worker watchdog |

---

## 13. Glossary

- **PII:** Personally Identifiable Information.
- **PAN:** Permanent Account Number (India, income-tax ID).
- **Aadhaar:** 12-digit Indian national ID (UIDAI).
- **Luhn:** Mod-10 checksum used by payment cards.
- **Verhoeff:** Dihedral-group checksum used by Aadhaar.
- **Segment:** The smallest scan unit — a text line or a CSV cell.
- **Canonical key:** Normalised form of an entity value used for pseudonym mapping.
