import { describe, it, expect } from 'vitest';
import { scanSegments } from '../../../src/engine/scan';

describe('scanSegments Integration, Windowing & ReDoS', () => {
  it('scans multi-line segments and returns sorted non-overlapping entities', () => {
    const res = scanSegments([
      { id: 0, row: 0, col: null, text: 'Email Alice@Example.com and IP 192.168.1.10' },
      { id: 1, row: 1, col: null, text: 'Card 4111 1111 1111 1111 (bad 4111 1111 1111 1112)' },
    ]);

    expect(res.isMocked).toBe(false);
    expect(res.counts.EMAIL).toBe(1);
    expect(res.counts.IP_ADDRESS).toBe(1);
    expect(res.counts.CREDIT_CARD).toBe(1);
    expect(res.counts.total).toBe(3);
    expect(res.rejected.CREDIT_CARD).toBe(1);
  });

  it('handles >100k character segments with windowing and finds entities near seams', () => {
    const filler = 'x'.repeat(10_005);
    // Place an email right around 99,980..100,005 and another at 105,000
    const longLine =
      filler.repeat(9) +
      'x'.repeat(9965) +
      ' seam@example.com ' +
      'y'.repeat(5000) +
      ' tail@example.com ';

    expect(longLine.length).toBeGreaterThan(100_000);

    const start = performance.now();
    const res = scanSegments([{ id: 0, row: 0, col: null, text: longLine }]);
    const elapsed = performance.now() - start;

    expect(elapsed).toBeLessThan(2000);
    expect(res.entities.map((e) => e.canonicalKey)).toContain('seam@example.com');
    expect(res.entities.map((e) => e.canonicalKey)).toContain('tail@example.com');
  });

  it('completes 100k-char ReDoS fuzz payloads in < 1 second each', () => {
    const fuzzInputs = [
      'a'.repeat(100_000),
      '1'.repeat(100_000),
      '@'.repeat(100_000),
      '.'.repeat(100_000),
      '-'.repeat(100_000),
      ':'.repeat(100_000),
      '1 '.repeat(50_000),
    ];

    for (const payload of fuzzInputs) {
      const start = performance.now();
      scanSegments([{ id: 0, row: 0, col: null, text: payload }]);
      const elapsed = performance.now() - start;
      expect(elapsed).toBeLessThan(1000);
    }
  });
});
