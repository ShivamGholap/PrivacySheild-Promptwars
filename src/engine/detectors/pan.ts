import type { DetectorResult } from '../types';
import { validatePanStructure } from '../validators/pan';
import { hasAlnumBoundary } from './boundaries';

const PAN_CANDIDATE_RE = /[A-Za-z]{5}\d{4}[A-Za-z]/g;

export function detectPan(text: string, segmentId: number): DetectorResult {
  if (text.length < 10) {
    return { candidates: [], rejectedCount: 0 };
  }

  const candidates: DetectorResult['candidates'] = [];
  let rejectedCount = 0;

  PAN_CANDIDATE_RE.lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = PAN_CANDIDATE_RE.exec(text)) !== null) {
    const raw = match[0];
    const start = match.index;
    const end = start + raw.length;

    if (!hasAlnumBoundary(text, start, end)) {
      continue;
    }

    const validation = validatePanStructure(raw);
    if (!validation.matchesFormat) {
      continue;
    }

    if (!validation.validHolderType) {
      rejectedCount++;
      continue;
    }

    const canonicalKey = raw.toUpperCase();
    candidates.push({
      type: 'PAN',
      segmentId,
      start,
      end,
      raw,
      canonicalKey,
      confidence: raw === canonicalKey ? 'MEDIUM' : 'LOW',
      validator: 'structure',
    });
  }

  return { candidates, rejectedCount };
}
