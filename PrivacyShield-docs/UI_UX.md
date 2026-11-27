# PrivacyShield — UI / UX Specification

Companion to `PRD.md`. Implements FR-01…FR-19, FR-21 and NFR-04.

---

## 1. Design Principles

1. **Trust through visibility.** A persistent "Processed locally" badge; no spinners that imply uploading.
2. **One screen, one flow.** Single-page app, no routing: Input → Controls → Audit → Diff.
3. **Show, don't tell.** Highlighting + side-by-side diff is the primary explanation of what the tool did.
4. **Never colour alone.** Every entity type has a colour, an icon and a text label.
5. **Fast first success.** "Load sample" is the most prominent call-to-action on the empty state.

---

## 2. Information Architecture

```
App
├── Header (logo, tagline, LocalBadge, About button, Theme toggle)
├── InputPanel
│   ├── Tabs: [Paste text] [Upload file]
│   ├── SampleLoader (Load sample ▾: Text sample | CSV sample)
│   └── Clear all
├── ControlsBar
│   ├── ModeSelector (Full | Partial | Pseudonymize)
│   ├── Options (Include type label in full mask)
│   └── EntityToggles (6 chips, each with live count)
├── AuditBar
│   ├── Totals + per-type counts + rejected-by-validation + time
│   └── ExportBar (Download, Copy)
├── DiffView
│   ├── Original pane | Sanitized pane (row-aligned)
│   └── CsvTableView (for .csv input)
├── MappingPanel (collapsible; pseudonym mode only)
└── Footer (limits notice, prompt log link, version)
```

---

## 3. Layout (desktop ≥ 1024 px)

```
┌──────────────────────────────────────────────────────────────────────────┐
│ 🛡 PrivacyShield   Sanitize PII — entirely in your browser   [● Local] [?] │
├──────────────────────────────────────────────────────────────────────────┤
│ [Paste text] [Upload file]                    [Load sample ▾] [Clear all] │
│ ┌──────────────────────────────────────────────────────────────────────┐ │
│ │  Paste text here, drop a .txt/.csv, or load a sample …               │ │
│ └──────────────────────────────────────────────────────────────────────┘ │
├──────────────────────────────────────────────────────────────────────────┤
│ Mode: (Full) (Partial) (Pseudonymize)   ☐ Show type in [REDACTED:TYPE]   │
│ [✉ Email 4] [☎ Phone 3] [⌁ IP 2] [PAN 1] [Aadhaar 2] [💳 Card 3]  (toggles)│
├──────────────────────────────────────────────────────────────────────────┤
│ 15 entities found · 6 candidates rejected by validation · 38 ms           │
│                                             [⬇ Download] [⧉ Copy]        │
├───────────────────────────────────┬──────────────────────────────────────┤
│ ORIGINAL                          │ SANITIZED                            │
│ 1 Contact jane@example.com …      │ 1 Contact EMAIL_01 …                 │
│ 2 Card 4111 1111 1111 1111        │ 2 Card CARD_01                       │
├───────────────────────────────────┴──────────────────────────────────────┤
│ ▸ Pseudonym mapping (session only)                                       │
├──────────────────────────────────────────────────────────────────────────┤
│ Limits: detects 6 pattern types; does not detect names or addresses.     │
└──────────────────────────────────────────────────────────────────────────┘
```

### Responsive behaviour
- **≥ 1024 px:** two-column diff (50/50).
- **640–1023 px:** two-column diff retained with smaller type; controls wrap.
- **< 640 px:** diff switches to a **tabbed view** (Original | Sanitized) with a segmented control; audit bar becomes a horizontally scrollable chip row; Download button becomes sticky at the bottom.

---

## 4. Components

| Component | Responsibility |
|---|---|
| `Header` | Brand, tagline, `PrivacyBadge`, About modal trigger, theme toggle |
| `PrivacyBadge` | Pill: lock icon + "Processed locally — nothing is uploaded". Click opens About modal with offline test instructions |
| `InputPanel` | Tabs, textarea, `FileDropzone`, `SampleLoader`, clear button |
| `FileDropzone` | Drag/drop and picker; validates extension and size; shows file chip (name, size, remove) |
| `SampleLoader` | Split button: primary "Load sample" (text); dropdown "CSV sample" |
| `ModeSelector` | Accessible radio-group styled as segmented control |
| `EntityToggles` | Six toggle chips (checkbox semantics) with count badges |
| `AuditBar` | Totals, per-type counts, rejected count, scan duration |
| `ExportBar` | Download and Copy buttons with success feedback |
| `DiffView` | Row-aligned grid of original/sanitized rows |
| `HighlightedText` | Renders a segment with entity spans as `<mark>`-style elements (React text nodes only) |
| `CsvTableView` | Table variant of the diff for CSV input |
| `MappingPanel` | Table: placeholder ↔ original (volatile memory only, masked by default with reveal on click; strictly excluded from exported audit reports), entity type, occurrences |
| `Toast` | Non-blocking confirmations ("Copied", "Downloaded") |
| `AboutModal` | Privacy explanation, detection scope, limits, offline test steps, prompt log link |

---

## 5. Entity Visual Language

| Entity | Lucide icon | Label | Pill Background (HEX / Alpha) | Foreground Text | Contrast on Surface | Accent Border |
|---|---|---|---|---|---|---|
| `EMAIL` | `Mail` | Email | `rgba(99, 102, 241, 0.15)` | `#A5B4FC` | 7.61:1 (AAA) | `#6366F1` |
| `PHONE` | `Phone` | Phone | `rgba(16, 185, 129, 0.15)` | `#6EE7B7` | 9.30:1 (AAA) | `#10B981` |
| `IP_ADDRESS` | `Network` | IP | `rgba(6, 182, 212, 0.15)` | `#67E8F9` | 9.60:1 (AAA) | `#06B6D4` |
| `PAN` | `IdCard` | PAN | `rgba(245, 158, 11, 0.15)` | `#FCD34D` | 9.66:1 (AAA) | `#F59E0B` |
| `AADHAAR` | `Fingerprint` | Aadhaar | `rgba(168, 85, 247, 0.15)` | `#D8B4FE` | 8.58:1 (AAA) | `#A855F7` |
| `CREDIT_CARD` | `CreditCard` | Card | `rgba(244, 63, 94, 0.15)` | `#FDA4AF` | 8.21:1 (AAA) | `#F43F5E` |

> If an icon name is unavailable in the pinned `lucide-react` version, substitute `Hash` (PAN) or `ScanFace` (Aadhaar). Keep a single `entityMeta` lookup so only one file changes.

- Highlights have a 2 px bottom border in the entity colour (second non-colour cue) and a `title`/tooltip: *"Credit card · Luhn valid · High confidence"*.
- In the sanitized pane, replacement tokens are shown with a subtle dashed outline and the same hue so users can see *what replaced what*.

---

## 6. Interaction Flows

### 6.1 First visit (empty state)
- Input area shows placeholder text, and a centred illustration with two actions: **Load sample** (primary) and **Upload file** (secondary).
- Controls and audit bars are visible but disabled and show neutral states (`0 entities found`, `0 ms`, or `—`). **All metrics are strictly dynamic and driven by actual Web Worker scan results; hardcoded demo figures are never displayed in the production UI.**

### 6.2 Paste text
1. User pastes → textarea updates immediately.
2. After 300 ms debounce the scan request is sent; the audit bar shows a thin indeterminate progress line (not a modal spinner).
3. Results stream in; highlights appear; counts animate.

### 6.3 Upload file
1. Drop or pick a file; validate extension (`.txt`, `.csv`) and size (configurable cap: default 10 MB, `MAX_FILE_SIZE_BYTES`).
2. Configurable warning threshold (> 2 MB, `LARGE_FILE_WARNING_BYTES`): inline warning "Large file — processing may take a few seconds".
3. File is read via the browser `File` API (local only). To prevent main-thread DOM reflow lag, files exceeding the configurable virtual-viewer threshold (> 200 KB, `VIRTUAL_PREVIEW_THRESHOLD_BYTES`) render a **read-only virtual preview** with a file chip (name, size, line count). Files below 200 KB remain directly editable in the textarea.
4. Progress bar reflects worker `PROGRESS` messages during chunked scanning.

### 6.4 Switch mode
- Switching mode sends a `REDACT` request only (no re-scan). The right pane updates in < 150 ms for 1 MB.
- Pseudonymize mode auto-expands the mapping panel on first use.

### 6.5 Toggle entity types
- Toggling a chip re-runs redaction only; counts remain visible (greyed when excluded) so the user sees what is being left in.
- Excluded entities remain highlighted in the left pane with a "kept" striped style.

### 6.6 Download / Copy
- **Download:** filename `<original-name>.sanitized.<ext>`, or `sanitized.txt` for pasted text. Toast: "Downloaded sanitized.txt".
- **Copy:** copies the sanitized text (for CSV, the re-serialised CSV). Fallback to a selection-based copy if the Clipboard API is unavailable.

### 6.7 Clear all
- Confirmation is **not** required (no data persists), but a toast offers "Cleared" feedback. Mapping and results are dropped from memory.

---

## 7. Diff View Specification

- **Row-aligned grid:** each logical line (or CSV row) is one grid row with two cells, so soft-wrapped lines stay aligned without scroll synchronisation code.
- **Line numbers** in a gutter on each side.
- **Changed rows** get a subtle background tint; unchanged rows are neutral.
- **Performance:** each row uses `content-visibility: auto` with an intrinsic-size hint; first paint renders the first 500 rows, further rows render progressively via `IntersectionObserver`.
- **Jump navigation:** "Next / Previous detection" buttons and `J` / `K` keyboard shortcuts scroll to the next highlighted entity.
- **Hover:** hovering an entity on one side outlines its counterpart on the other side (by entity id).
- **CSV:** `CsvTableView` renders both tables with sticky header row; changed cells are tinted. A "Raw text" toggle is a *Could* item.

---

## 8. Copywriting

| Context | Copy |
|---|---|
| Tagline | "Sanitize PII in seconds — entirely in your browser." |
| Privacy badge | "Processed locally · nothing is uploaded" |
| Empty state | "Paste text, drop a .txt/.csv, or load a sample to begin." |
| Large file | "Large file — processing may take a few seconds." |
| Unsupported file | "Only .txt and .csv files are supported." |
| Too big | "File exceeds the 10 MB limit." |
| Limits notice | "PrivacyShield detects emails, phone numbers, IP addresses, PAN, Aadhaar and card numbers. It does not detect names, addresses or other free-form identifiers. Review output before sharing." |
| Pseudonym note | "Same value → same placeholder across the whole document." |
| Mapping warning | "This table links placeholders back to real values. Don't share it." |
| Worker error | "Something went wrong while scanning. Your data was not sent anywhere. Try again or reload." |

---

## 9. States

| State | UI |
|---|---|
| `idle` | Empty state, controls disabled |
| `loading` | File chip + progress bar while reading |
| `scanning` | Indeterminate line under audit bar; previous results stay visible (dimmed) until new ones arrive |
| `ready` | Full UI |
| `no-findings` | Positive message: "No PII patterns found. (Names and addresses are not checked.)" Download remains available |
| `error` | Inline alert with retry; worker restarted automatically |

---

## 10. Accessibility (WCAG 2.1 AA)

- Contrast ≥ 4.5:1 for all normal text/background pairs (WCAG 2.1 AA) and ≥ 3:1 for large text (≥18pt or ≥14pt bold).
- `text-primary` (`#F8FAFC`) achieves 17.06:1 on surface, 18.00:1 on card, 19.24:1 on canvas.
- `text-secondary` (`#94A3B8`) achieves 6.96:1 on surface, 7.34:1 on card, 7.85:1 on canvas.
- `text-muted` (`#7C8BA1`) achieves 5.16:1 on surface, 5.44:1 on card, 5.81:1 on canvas (exceeding the 4.5:1 threshold for normal text).
- Muted boundary text (`#64748B`, 3.75:1 on surface) is restricted to disabled states or large helper labels where the 3:1 threshold applies.
- Mode selector uses `role="radiogroup"`; entity chips use `aria-pressed`.
- Live region (`aria-live="polite"`) announces "15 entities found" after each scan.
- All icon-only buttons have `aria-label`.
- Full keyboard operation: `Tab` order follows visual order; `Ctrl/Cmd+Enter` forces re-scan; `J`/`K` jump between detections; `Esc` closes modals.
- Focus ring visible (2 px, offset) on all interactive elements.
- Respect `prefers-reduced-motion` (disable count animations).
- Diff panes have `role="region"` with labels "Original text" and "Sanitized text".

---

## 11. Design Tokens (Tailwind)

- Font: system UI stack for text; monospace stack for diff panes (no external font downloads — see `SECURITY.md`).
- Radius: `rounded-lg` cards, `rounded-full` chips.
- Spacing scale: Tailwind default (4 px base).
- Palette: neutral slate for surfaces; primary indigo-600; success emerald; warning amber; danger rose.
- Entity colours defined once as CSS variables / Tailwind theme extension keyed by the entity type names above.
- Dark mode via `class` strategy; default follows `prefers-color-scheme`; user choice stored in `localStorage` (non-sensitive).

---

## 12. Sample Loader Content (UX perspective)

The text sample is a realistic, deliberately **noisy** support-ticket + log mix containing: valid positives for all six types, repeated emails (to showcase pseudonym consistency), and decoys (Luhn-fail numbers, Verhoeff-fail numbers, version strings, timestamps, order IDs). The exact manifest is in `TESTING.md §5`.
