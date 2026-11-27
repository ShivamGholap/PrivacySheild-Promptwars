import { ENTITY_PRIORITY } from './config';
import type { CandidateEntity } from './types';

function strictlyContains(a: CandidateEntity, b: CandidateEntity): boolean {
  return (
    a.start <= b.start &&
    a.end >= b.end &&
    a.end - a.start > b.end - b.start
  );
}

function overlaps(a: CandidateEntity, b: CandidateEntity): boolean {
  return a.start < b.end && a.end > b.start;
}

/**
 * Resolves overlapping candidates within a single segment according to:
 * 1. Containment (container always wins)
 * 2. Entity priority (CREDIT_CARD > AADHAAR > PAN > EMAIL > IP_ADDRESS > PHONE)
 * 3. Length (longer span wins)
 * 4. Position (earlier start wins)
 */
export function resolveSegmentOverlaps(
  candidates: CandidateEntity[]
): CandidateEntity[] {
  if (candidates.length <= 1) {
    return [...candidates];
  }

  // Pass 1: Eliminate candidates strictly contained inside another candidate
  const nonContained = candidates.filter(
    (c, idx) =>
      !candidates.some(
        (other, otherIdx) => otherIdx !== idx && strictlyContains(other, c)
      )
  );

  // Pass 2: Sort by priority desc, length desc, start asc
  const ranked = [...nonContained].sort((a, b) => {
    const prioDiff = ENTITY_PRIORITY[b.type] - ENTITY_PRIORITY[a.type];
    if (prioDiff !== 0) return prioDiff;

    const lenDiff = b.end - b.start - (a.end - a.start);
    if (lenDiff !== 0) return lenDiff;

    return a.start - b.start;
  });

  // Pass 3: Greedily select non-overlapping winners
  const accepted: CandidateEntity[] = [];
  for (const candidate of ranked) {
    if (!accepted.some((winner) => overlaps(winner, candidate))) {
      accepted.push(candidate);
    }
  }

  // Final output ordered by position
  accepted.sort((a, b) => a.start - b.start);
  return accepted;
}
