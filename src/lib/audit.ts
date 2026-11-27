import type {
  AuditEntry,
  EntityCountMap,
  RedactResult,
  ScanResult,
} from '@/state/types';

export interface AuditReport {
  generatedAt: string;
  note: string;
  currentDocument: {
    counts: EntityCountMap;
    rejected: EntityCountMap;
    redacted: EntityCountMap;
    retained: EntityCountMap;
    scanDurationMs: number;
    redactDurationMs: number;
    segmentCount: number;
  } | null;
  sessionAuditHistory: AuditEntry[];
}

/**
 * Builds an aggregate-only JSON audit report from active scan/redaction
 * results and volatile session history.
 * Strictly excludes original document text, raw PII, and pseudonym mappings.
 */
export function buildAuditReport(
  scan: ScanResult | null,
  redaction: RedactResult | null,
  auditHistory: AuditEntry[]
): AuditReport {
  return {
    generatedAt: new Date().toISOString(),
    note: 'Local measured aggregate audit telemetry only. Original document content, raw PII, and reversible pseudonym mappings are strictly excluded.',
    currentDocument: scan
      ? {
          counts: { ...scan.counts },
          rejected: { ...scan.rejected },
          redacted: redaction
            ? { ...redaction.stats.replaced }
            : {
                EMAIL: 0,
                PHONE: 0,
                IP_ADDRESS: 0,
                PAN: 0,
                AADHAAR: 0,
                CREDIT_CARD: 0,
                total: 0,
              },
          retained: redaction
            ? { ...redaction.stats.kept }
            : {
                EMAIL: 0,
                PHONE: 0,
                IP_ADDRESS: 0,
                PAN: 0,
                AADHAAR: 0,
                CREDIT_CARD: 0,
                total: 0,
              },
          scanDurationMs: scan.durationMs,
          redactDurationMs: redaction ? redaction.durationMs : 0,
          segmentCount: scan.segmentCount,
        }
      : null,
    sessionAuditHistory: auditHistory.map((entry) => ({
      ...entry,
      countsByType: { ...entry.countsByType },
    })),
  };
}
