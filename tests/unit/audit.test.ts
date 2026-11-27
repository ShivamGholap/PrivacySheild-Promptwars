import { describe, expect, it } from 'vitest';
import { DEFAULT_OPTIONS } from '@/lib/config';
import { buildAuditReport } from '@/lib/audit';
import { parseTextDocument } from '@/engine/document';
import { redactDocument } from '@/engine/redact';
import { scanSegments } from '@/engine/scan';

describe('P5 Audit Report & Privacy Guarantees', () => {
  it('captures all 6 category counts, detected/redacted/retained/rejected totals, and excludes PII/mappings', () => {
    const rawText = [
      'Email: alice@example.com',
      'Phone: +91 98765 43210',
      'IP: 192.168.1.10',
      'PAN: ABCPE1234F',
      'Aadhaar: 2345 6789 0124',
      'Card: 4111 1111 1111 1111',
      'Decoy card: 4111 1111 1111 1112',
    ].join('\n');

    const doc = parseTextDocument(rawText);
    const scan = scanSegments(doc.segments);
    const redaction = redactDocument(doc, scan, {
      ...DEFAULT_OPTIONS,
      mode: 'PSEUDONYM',
      enabledTypes: {
        ...DEFAULT_OPTIONS.enabledTypes,
        PAN: false, // keep 1 entity retained
      },
    });

    const report = buildAuditReport(scan, redaction, [
      {
        id: 'audit-1',
        timestamp: '12:00:00',
        sourceLabel: 'sample.txt',
        kind: 'text',
        totalEntities: scan.counts.total,
        redactedCount: redaction.stats.replaced.total,
        retainedCount: redaction.stats.kept.total,
        rejectedCount: scan.rejected.total,
        countsByType: {
          EMAIL: scan.counts.EMAIL,
          PHONE: scan.counts.PHONE,
          IP_ADDRESS: scan.counts.IP_ADDRESS,
          PAN: scan.counts.PAN,
          AADHAAR: scan.counts.AADHAAR,
          CREDIT_CARD: scan.counts.CREDIT_CARD,
        },
        mode: 'PSEUDONYM',
        durationMs: scan.durationMs,
        redactDurationMs: redaction.durationMs,
      },
    ]);

    expect(report.currentDocument).not.toBeNull();
    expect(report.currentDocument?.counts.EMAIL).toBe(1);
    expect(report.currentDocument?.counts.PHONE).toBe(1);
    expect(report.currentDocument?.counts.IP_ADDRESS).toBe(1);
    expect(report.currentDocument?.counts.PAN).toBe(1);
    expect(report.currentDocument?.counts.AADHAAR).toBe(1);
    expect(report.currentDocument?.counts.CREDIT_CARD).toBe(1);
    expect(report.currentDocument?.counts.total).toBe(6);
    expect(report.currentDocument?.redacted.total).toBe(5);
    expect(report.currentDocument?.retained.total).toBe(1);
    expect(report.currentDocument?.rejected.total).toBeGreaterThanOrEqual(1);
    expect(report.currentDocument?.scanDurationMs).toBeGreaterThanOrEqual(0);
    expect(report.currentDocument?.redactDurationMs).toBeGreaterThanOrEqual(0);

    // Privacy check: serialized JSON must NEVER contain raw PII or pseudonym placeholders
    const json = JSON.stringify(report);
    expect(json).not.toContain('alice@example.com');
    expect(json).not.toContain('98765');
    expect(json).not.toContain('192.168.1.10');
    expect(json).not.toContain('ABCPE1234F');
    expect(json).not.toContain('2345 6789 0124');
    expect(json).not.toContain('4111 1111 1111 1111');
    expect(json).not.toContain('EMAIL_01');
  });

  it('handles empty/null scan and redaction cleanly', () => {
    const report = buildAuditReport(null, null, []);
    expect(report.currentDocument).toBeNull();
    expect(report.sessionAuditHistory).toEqual([]);
  });
});
