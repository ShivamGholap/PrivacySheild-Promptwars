import { describe, it, expect, vi } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { DEFAULT_OPTIONS } from '@/lib/config';
import { parseTextDocument } from '@/engine/document';
import { scanSegments } from '@/engine/scan';
import { redactDocument } from '@/engine/redact';

describe('Security Harness & CSP Verification', () => {
  it('contains strict Content Security Policy meta tag in index.html', () => {
    const htmlPath = resolve(process.cwd(), 'index.html');
    const html = readFileSync(htmlPath, 'utf-8');

    expect(html).toContain('http-equiv="Content-Security-Policy"');
    expect(html).toContain("connect-src 'none'");
    expect(html).toContain("default-src 'self'");
    expect(html).toContain("object-src 'none'");
    expect(html).toContain("frame-src 'none'");
    expect(html).toContain("form-action 'none'");
    expect(html).toContain("base-uri 'none'");
  });

  it('contains host-level CSP and security headers in public/_headers', () => {
    const headersPath = resolve(process.cwd(), 'public/_headers');
    const headers = readFileSync(headersPath, 'utf-8');

    expect(headers).toContain("connect-src 'none'");
    expect(headers).toContain("frame-ancestors 'none'");
    expect(headers).toContain('X-Frame-Options: DENY');
    expect(headers).toContain('X-Content-Type-Options: nosniff');
    expect(headers).toContain('Referrer-Policy: no-referrer');
  });

  it('blocks runtime fetch calls via test isolation trap', () => {
    expect(() => {
      globalThis.fetch('https://example.com');
    }).toThrow(/SECURITY VIOLATION/);
  });

  it('keeps localStorage and sessionStorage clean on initialization', () => {
    const allowedKeys = new Set(['ps_theme', 'ps_last_mode']);
    const storage = typeof window !== 'undefined' ? window.localStorage : undefined;
    if (storage && typeof storage.length === 'number') {
      for (let i = 0; i < storage.length; i++) {
        const key = storage.key(i);
        if (key !== null) {
          expect(allowedKeys.has(key)).toBe(true);
        }
      }
    }
    if (typeof window !== 'undefined' && window.sessionStorage) {
      expect(window.sessionStorage.length).toBe(0);
    }
  });

  it('scans production dist/ JS bundles for banned network APIs against an audited allow-list', () => {
    const assetsDir = resolve(process.cwd(), 'dist/assets');
    if (!existsSync(assetsDir)) {
      return;
    }
    const jsFiles = readdirSync(assetsDir).filter((f) => f.endsWith('.js'));
    expect(jsFiles.length).toBeGreaterThan(0);

    // Zero occurrences permitted anywhere in dist/assets/*.js
    const strictlyBanned = [
      /\bEventSource\b/g,
      /\bsendBeacon\b/g,
      /\bimportScripts\b/g,
      /\bWebSocket\b/g,
    ];

    for (const file of jsFiles) {
      const code = readFileSync(resolve(assetsDir, file), 'utf-8');
      for (const pattern of strictlyBanned) {
        expect(code.match(pattern) ?? []).toHaveLength(0);
      }

      if (file.startsWith('sanitizer.worker')) {
        // Worker bundle: 0 fetch() calls; at most 1 audited XMLHttpRequest from unused PapaParse NetworkStreamer
        expect((code.match(/\bXMLHttpRequest\b/g) ?? []).length).toBeLessThanOrEqual(1);
        expect(code.match(/\bfetch\s*\(/g) ?? []).toHaveLength(0);
      } else {
        // Main bundle audited allow-list:
        // - Vite modulepreload polyfill uses fetch(h.href,p) (1 occurrence)
        // - PapaParse unused NetworkStreamer references XMLHttpRequest (<= 2 occurrences)
        expect((code.match(/\bfetch\s*\(/g) ?? []).length).toBeLessThanOrEqual(1);
        expect((code.match(/\bXMLHttpRequest\b/g) ?? []).length).toBeLessThanOrEqual(2);
      }
    }
  });

  it('never writes PII or mappings to browser storage during full scan and pseudonymization', () => {
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');
    const doc = parseTextDocument(
      'Email: alice@example.com, Phone: +91 98765 43210, Card: 4111 1111 1111 1111'
    );
    const scan = scanSegments(doc.segments);
    const redaction = redactDocument(doc, scan, {
      ...DEFAULT_OPTIONS,
      mode: 'PSEUDONYM',
    });

    expect(redaction.mapping.length).toBe(3);
    expect(setItemSpy).not.toHaveBeenCalled();
    setItemSpy.mockRestore();
  });
});
