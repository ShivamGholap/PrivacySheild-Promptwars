import {
  SEGMENT_MAX_LENGTH,
  WINDOW_OVERLAP,
  WINDOW_SIZE,
} from '../config';
import type { CandidateEntity, DetectorResult, Segment } from '../types';

export type WindowDetectorFn = (
  text: string,
  segmentId: number
) => DetectorResult;

/**
 * Scans a segment, applying sliding-window partitioning when segment length
 * exceeds SEGMENT_MAX_LENGTH (100,000 chars) to prevent regex stalls.
 */
export function scanWithWindowing(
  segment: Segment,
  detector: WindowDetectorFn
): DetectorResult {
  const { text, id: segmentId } = segment;

  if (text.length <= SEGMENT_MAX_LENGTH) {
    return detector(text, segmentId);
  }

  const allCandidates: CandidateEntity[] = [];
  const seenKeys = new Set<string>();
  let totalRejected = 0;

  const step = WINDOW_SIZE - WINDOW_OVERLAP;
  for (let offset = 0; offset < text.length; offset += step) {
    const slice = text.slice(offset, offset + WINDOW_SIZE);
    const res = detector(slice, segmentId);

    for (const c of res.candidates) {
      const absStart = offset + c.start;
      const absEnd = offset + c.end;
      const key = `${c.type}:${absStart}:${absEnd}`;
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        allCandidates.push({
          ...c,
          start: absStart,
          end: absEnd,
        });
      }
    }

    totalRejected += res.rejectedCount;
    if (offset + WINDOW_SIZE >= text.length) {
      break;
    }
  }

  return {
    candidates: allCandidates,
    rejectedCount: totalRejected,
  };
}
