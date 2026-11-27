import { DEFAULT_SCAN_OPTIONS } from './config';
import { detectAadhaar } from './detectors/aadhaar';
import { detectCreditCards } from './detectors/creditCard';
import { detectEmails } from './detectors/email';
import { detectIpAddresses } from './detectors/ip';
import { detectPan } from './detectors/pan';
import { detectPhones } from './detectors/phone';
import { scanWithWindowing } from './detectors/windowing';
import { resolveSegmentOverlaps } from './resolver';
import type {
  CandidateEntity,
  Entity,
  EntityCountMap,
  ScanOptions,
  ScanResult,
  Segment,
} from './types';

function createEmptyCountMap(): EntityCountMap {
  return {
    EMAIL: 0,
    PHONE: 0,
    IP_ADDRESS: 0,
    PAN: 0,
    AADHAAR: 0,
    CREDIT_CARD: 0,
    total: 0,
  };
}

/**
 * Scans an array of document segments, runs all 6 detectors with validation
 * and windowing, resolves overlaps, and returns ordered Entity records.
 *
 * Note: Detection-only phase (P2). Does not perform redaction or pseudonymization.
 */
export function scanSegments(
  segments: Segment[],
  options: ScanOptions = DEFAULT_SCAN_OPTIONS
): ScanResult {
  const startTime = performance.now();
  const entities: Entity[] = [];
  const counts = createEmptyCountMap();
  const rejected = createEmptyCountMap();
  let entityIdSeq = 1;

  for (const segment of segments) {
    const cardRes = scanWithWindowing(segment, (txt, segId) =>
      detectCreditCards(txt, segId, options)
    );
    const aadhaarRes = scanWithWindowing(segment, detectAadhaar);
    const panRes = scanWithWindowing(segment, detectPan);
    const emailRes = scanWithWindowing(segment, detectEmails);
    const ipRes = scanWithWindowing(segment, detectIpAddresses);
    const phoneRes = scanWithWindowing(segment, (txt, segId) =>
      detectPhones(txt, segId, options)
    );

    rejected.CREDIT_CARD += cardRes.rejectedCount;
    rejected.AADHAAR += aadhaarRes.rejectedCount;
    rejected.PAN += panRes.rejectedCount;
    rejected.EMAIL += emailRes.rejectedCount;
    rejected.IP_ADDRESS += ipRes.rejectedCount;
    rejected.PHONE += phoneRes.rejectedCount;

    const pooled: CandidateEntity[] = [
      ...cardRes.candidates,
      ...aadhaarRes.candidates,
      ...panRes.candidates,
      ...emailRes.candidates,
      ...ipRes.candidates,
      ...phoneRes.candidates,
    ];

    const resolved = resolveSegmentOverlaps(pooled);

    for (const item of resolved) {
      entities.push({
        id: `ent-${entityIdSeq++}`,
        ...item,
      });
      counts[item.type] += 1;
      counts.total += 1;
    }
  }

  rejected.total =
    rejected.EMAIL +
    rejected.PHONE +
    rejected.IP_ADDRESS +
    rejected.PAN +
    rejected.AADHAAR +
    rejected.CREDIT_CARD;

  const durationMs = Number(
    Math.max(0, performance.now() - startTime).toFixed(2)
  );

  return {
    entities,
    counts,
    rejected,
    durationMs,
    segmentCount: segments.length,
    isMocked: false,
  };
}
