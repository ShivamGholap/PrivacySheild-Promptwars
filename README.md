# PrivacyShield

A client-only, zero-egress PII detection and redaction tool built with React, TypeScript, Vite, Tailwind CSS, and Web Workers.

## Privacy & Local Processing

- **100% Client-Side:** All parsing, detection, validation, and redaction happen inside the user's browser.
- **No Network Egress:** Enforced by strict Content Security Policy (`connect-src 'none'`), ESLint AST bans on network APIs, runtime test traps, and zero external CDNs or analytics.
- **Volatile Memory Only:** Document text, detected entities, and pseudonym mappings are never persisted to `localStorage`, `sessionStorage`, `IndexedDB`, or cookies.

## Setup & Development

### Prerequisites
- Node.js 20+ and npm

### Install Dependencies
```bash
npm install
```

### Available Scripts
- `npm run dev` — Start the Vite development server
- `npm run build` — Typecheck and create production static bundle in `dist/`
- `npm run preview` — Preview the production build locally
- `npm run lint` — Run ESLint (including network-API security bans)
- `npm run typecheck` — Run strict TypeScript typechecking
- `npm run test` — Run the Vitest suite
- `npm run test:coverage` — Run tests with v8 coverage report

## Project Structure
- `src/components/` — UI components (Header, PrivacyBadge, etc.)
- `src/engine/` — Pure TypeScript PII detection & redaction engine (Phase P1–P3)
- `src/worker/` — Isolated Web Worker & protocol handlers (Phase P4)
- `src/state/` — React Context + reducer state management
- `src/styles/` — Tailwind CSS & design tokens
- `tests/` — Unit, security, and component tests
- `PrivacyShield-docs/` — Core architectural & design specifications
- `docs/PROMPT_LOG.md` — AI-assisted engineering prompt log
