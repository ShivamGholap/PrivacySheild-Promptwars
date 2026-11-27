# PrivacyShield — Implementation Plan

Companion to all other docs. Assumes a **24–36 hour hackathon** with **1–3 developers**, building in Google Antigravity IDE with AI-assisted development. Every AI-assisted step must be recorded in `docs/PROMPT_LOG.md` (FR-20).

---

## 1. Guiding Rules

1. **UI-First, Engine-Second (Approved Roadmap).** Build the complete responsive UI, design system, and typed state architecture first using clearly isolated mock services; then implement the pure TypeScript engine and Web Worker in P2–P3 without altering the UI contracts.
2. **Vertical slice early.** By the end of Phase P1, all UI screens, navigation, controls, diff views, and interactive workflows function end-to-end on synthetic/mock data.
3. **Docs are the contract.** Entity names, option names, message types and folder layout come from `ARCHITECTURE.md` and `PII_ENGINE.md`; don't invent new ones.
4. **Test as you go.** Each UI component and engine module ships with its tests in the same commit.
5. **Privacy checks are not optional.** CSP, lint bans and the offline test are enforced from P0 onwards.
6. **Freeze scope** at the cut line in §6.

---

## 2. Dependencies

**Runtime:** `react`, `react-dom`, `papaparse`, `lucide-react`.
**Dev:** `typescript`, `vite`, `@vitejs/plugin-react`, `tailwindcss` (+ `@tailwindcss/vite` for v4), `vitest`, `@vitest/coverage-v8`, `jsdom`, `@testing-library/react`, `@testing-library/user-event`, `@types/papaparse`, `eslint`, `typescript-eslint`, optionally `fast-check` for property tests.

Pin exact versions in the lockfile at scaffold time; use `npm ci` thereafter.

---

## 3. Phases

### P0 — Setup (≈ 1–1.5 h)
**Tasks**
- Scaffold Vite + React + TypeScript project; add Tailwind, Lucide, Papa Parse, Vitest.
- Create the folder layout from `ARCHITECTURE.md §3`; copy the seven docs into `docs/`; create `docs/PROMPT_LOG.md`.
- Configure strict TypeScript, ESLint (including **network-API ban rules**), Vitest (node + jsdom projects, coverage thresholds), path aliases.
- Add production CSP to `index.html` and `public/_headers`.
- Add npm scripts: `dev`, `build`, `preview`, `lint`, `typecheck`, `test`, `test:coverage`.

**Done when:** `npm run dev`, `lint`, `typecheck`, `test` all run (even with placeholder tests); a "Hello PrivacyShield" page renders; repo committed.

### P1 — Complete UI Implementation (Mocked State & Service Layer)
**Tasks**
1. Typed state interfaces (`src/state/types.ts`, `sanitizerReducer.ts`, `SanitizerContext.tsx`) and clearly identified mock service functions (`src/lib/mockService.ts`) using synthetic data only.
2. Dashboard overview & telemetry tiles (zero hardcoded metrics in empty state; driven by mock scan state).
3. Unified Sanitization Workspace: `InputPanel`, `FileDropzone` (configurable thresholds: 200 KB virtual preview, 2 MB warning, 10 MB cap), `SampleLoader`.
4. `ControlsBar`: `ModeSelector` (`FULL`, `PARTIAL`, `PSEUDONYM`), `EntityToggles` (6 chips), full-mask type label toggle.
5. `AuditBar`, `ExportBar` (download / copy actions), `Toast`.
6. Side-by-side `DiffView` (`DiffRow`, `HighlightedText`, hover coupling, `J`/`K` jump navigation) and `CsvTableView`.
7. `MappingPanel` (volatile in-memory display, masked by default with reveal toggle, security warning).
8. `AnalyticsScreen` (entity breakdown, validation precision funnel, session audit history).
9. `SettingsScreen` (optional issuer-prefix toggle, strict phone mode, configurable file limits, CSV formula protection).
10. Responsive navigation, mobile drawers/tabs, and `AboutModal`.

**Done when:** Every screen and interactive UI workflow works on synthetic/mock data; component tests pass; `lint`, `typecheck`, `test`, and `build` are green.

### P2 — PII Detection & Redaction Engine (Validators, Detectors, Resolver, Redactors)
**Tasks**
- Implement `config.ts` and pure TypeScript validators: `luhn`, `verhoeff`, `issuer`.
- Implement 6 linear-time detectors (`creditCard`, `aadhaar`, `pan`, `email`, `ip`, `phone`) with shared boundary rules.
- Implement `document.ts`, `csv.ts` (Papa Parse wrappers), `resolver.ts` (containment → priority → length → position), and redactors (`full`, `partial`, `pseudonym` with `EMAIL_nn` namespaces).
- Unit & integration tests from `TESTING.md §3`.

**Done when:** Engine passes unit + integration tests; engine coverage ≥ 90 %.

### P3 — Web Worker Layer & Engine Integration
**Tasks**
- `protocol.ts` types, `handler.ts` (chunked scan, progress, cancel, clear), `sanitizer.worker.ts` shim.
- `workerClient.ts` (request ids, stale-response dropping, watchdog, auto-restart) and `useSanitizer` hook replacing `mockService.ts`.
- Handler tests (protocol, cancel, `NO_DOCUMENT`).

**Done when:** UI runs real PII detection & redaction inside the Web Worker; main thread stays responsive on a 5 MB file.

### P4 — Samples and Golden Manifest
**Tasks**
- Author the noisy text sample and CSV sample inside `lib/samples.ts` (inlined, no fetch).
- Run the scan, hand-review each detection, then **freeze the manifest** in `TESTING.md §5` and encode it as a golden test.

**Done when:** 1-click sample load demonstrates every feature; golden test green.

### P5 — Security, Performance, QA
**Tasks**
- Verify CSP in the production preview build; add `dist/` scan test, storage-whitelist test, XSS fixtures.
- Performance generators and budget tests (1 MB < 500 ms, 10 MB < 5 s).
- Manual QA checklist (`TESTING.md §9`) across browsers; offline flow; WCAG 2.1 AA audit.

**Done when:** `SECURITY.md §10` checklist fully ticked; budgets met.

### P6 — Polish, Docs, Demo
**Tasks**
- Finalise README and `docs/PROMPT_LOG.md`.
- Deploy to a static host (with `_headers` applied); smoke-test with network off.
- Rehearse the 3-minute demo script (`TESTING.md §12`); tag `v1.0.0`.

**Done when:** deployed URL works offline after first load; demo rehearsed twice.

---

## 4. Timeline (36 h example, 2 developers)

| Block | Dev A (engine / worker) | Dev B (UI) |
|---|---|---|
| Hours 0–2 | P0 together | P0 together |
| Hours 2–4 | P1 validators | Shell, tokens, entity meta, mock data |
| Hours 4–10 | P2 detectors | Input panel, dropzone, controls (mock data) |
| Hours 10–14 | P3 resolver, redactors, CSV | Audit bar, diff view (mock data) |
| Hours 14–17 | P4 worker layer | Hook up real worker; export bar |
| Hours 17–22 | Support integration; samples (P4) | Mapping panel, CSV table, mobile, About modal |
| Hours 22–28 | P5 security/perf | P5 accessibility, cross-browser |
| Hours 28–34 | P6 docs, deploy | P6 polish, demo assets |
| Hours 34–36 | Buffer, rehearsal | Buffer, rehearsal |

**Solo developer:** follow phase order strictly (P0 → P1 → P2 → P3 → P4 → P5 → P6); skip *Should/Could* items until P5 is complete.

---

## 5. Prompt Log (FR-20)

`docs/PROMPT_LOG.md` is a deliverable. Maintain it continuously, not at the end.

**Entry template**

| Field | Content |
|---|---|
| ID | Sequential (`PL-001`, …) |
| Timestamp | Local date/time |
| Phase | P0–P8 |
| Tool / model | Antigravity agent / model used |
| Prompt | The exact prompt text (redact any secrets) |
| Context | Files or docs referenced (e.g. `PII_ENGINE.md §8`) |
| Outcome | What was generated / changed |
| Files touched | Paths |
| Human review | What was edited, corrected or rejected, and why |
| Verification | Tests run / manual checks |

**Rules**
- Log every prompt that produced or changed code or documentation, including failed attempts that taught something.
- Never paste real PII into prompts or into the log — use the fake fixtures only.
- Include the prompts used to generate the seven docs as `PL-001`–`PL-007`.
- Add a short **Lessons learned** section at the end (what the AI got wrong, e.g. regex edge cases, checksum tables).

---

## 6. Scope Control

### Cut line (in order of what to drop first if time runs short)
1. FR-23 strict phone mode, FR-22 PWA, FR-21 theme toggle (Could).
2. Mapping export option (keep the on-screen mapping panel).
3. `J`/`K` jump navigation and hover-linking in the diff.
4. CSV table view polish (fall back to simple per-cell highlighting).
5. IPv6 support (keep IPv4) — only if absolutely necessary; the docs list IPv6 as in scope.

### Never cut
FR-01…FR-14, FR-16, FR-20, the CSP, the network lint rules, the offline test, the limits notice in the UI.

---

## 7. Risk Register

| Risk | Likelihood | Impact | Response |
|---|---|---|---|
| Regex edge cases produce false positives in demo | Medium | High | Golden manifest + decoy tests; freeze sample early; confidence tooltips |
| Worker bundling issues in Vite/Antigravity preview | Medium | High | Validate worker in P0 with a trivial echo; keep handler logic out of the shim |
| Diff view slow on large files | Medium | Medium | `content-visibility`, progressive rendering, 10 MB cap |
| Time lost on styling | High | Medium | Tailwind defaults, entity-colour tokens only, polish last |
| AI-generated code introduces network calls or logging | Low | High | Lint bans, `dist/` scan test, code review |
| Live demo environment lacks internet or has restrictions | Medium | Low | App is fully offline-capable; deploy plus local `preview` build as backup |
| Verhoeff/Luhn tables mistyped | Low | High | Test against the known vectors immediately in P1 |

---

## 8. Definition of Done (project)

- [ ] All **Must** requirements in `PRD.md §5` implemented and traced in `TESTING.md §10`.
- [ ] Tests green; engine coverage ≥ 90 %.
- [ ] Production build passes CSP, lint bans and `dist/` scan.
- [ ] Offline flow verified on the deployed build.
- [ ] 1-click sample loaders (text and CSV) work and match the golden manifest.
- [ ] Download produces correct `.txt` / `.csv` output.
- [ ] `docs/PROMPT_LOG.md` complete and linked from the README.
- [ ] README, About modal and `SECURITY.md` statements are consistent.
- [ ] Demo rehearsed; fallback recording saved.

---

## 9. Git Conventions

- Branches: `main` (always demo-able), short-lived `feat/<area>` branches.
- Commit style: `type(scope): summary` (e.g. `feat(engine): add Verhoeff validator`).
- Every commit that came from an AI prompt references its prompt-log ID in the body (e.g. `Prompt: PL-014`).
- Tag milestones: `p1-ui-complete`, `p3-engine-worker-complete`, `v1.0.0`.
