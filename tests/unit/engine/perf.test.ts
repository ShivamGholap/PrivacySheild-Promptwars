import { describe, expect, it } from 'vitest';
import { DEFAULT_OPTIONS } from '@/lib/config';
import { parseTextDocument } from '@/engine/document';
import { redactDocument } from '@/engine/redact';
import { scanSegments } from '@/engine/scan';

describe('P6 Performance & ReDoS Robustness', () => {
  it('scans and redacts a ~1 MB synthetic document within budget', () => {
    const line =
      'User alice@example.com from 192.168.1.10 paid with 4111 1111 1111 1111 and PAN ABCPE1234F.\n';
    const repeatCount = Math.ceil((1024 * 1024) / line.length);
    const bigText = line.repeat(repeatCount);

    const start = performance.now();
    const doc = parseTextDocument(bigText);
    const scan = scanSegments(doc.segments);
    const redaction = redactDocument(doc, scan, {
      ...DEFAULT_OPTIONS,
      mode: 'PSEUDONYM',
    });
    const elapsedMs = performance.now() - start;

    expect(scan.counts.total).toBeGreaterThan(repeatCount * 3);
    expect(redaction.outputText.length).toBeGreaterThan(0);
    expect(elapsedMs).toBeLessThan(3000);
  });

  it('guards against catastrophic backtracking (ReDoS) on 100k repeated characters', () => {
    const chars = ['a', '1', '@', '.', '-', ':'];
    for (const ch of chars) {
      const payload = ch.repeat(100_000);
      const doc = parseTextDocument(payload);
      const start = performance.now();
      const scan = scanSegments(doc.segments);
      const elapsedMs = performance.now() - start;

      expect(scan.segmentCount).toBe(1);
      expect(elapsedMs).toBeLessThan(1000);
    }
  });

  it('detects entities across 64 KB window boundaries on a 1 MB single-line input', () => {
    const pad = 'x'.repeat(65_500);
    const singleLine = `${pad} alice@example.com ${pad} 4111 1111 1111 1111 ${pad}`;
    const doc = parseTextDocument(singleLine);
    const scan = scanSegments(doc.segments);

    expect(scan.counts.EMAIL).toBe(1);
    expect(scan.counts.CREDIT_CARD).toBe(1);
  });
});
