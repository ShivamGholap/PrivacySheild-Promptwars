import type { DetectorResult } from '../types';
import { isValidVerhoeff } from '../validators/verhoeff';
import {
  allDigitsIdentical,
  countDigits,
  hasDigitBoundary,
  isPrecededByPlus,
} from './boundaries';

const AADHAAR_CANDIDATE_RE = /\d{12}|\d{4} \d{4} \d{4}|\d{4}-\d{4}-\d{4}/g;

function hasRepeatingFourDigitGroup(digits: string): boolean {
  const g1 = digits.slice(0, 4);
  const g2 = digits.slice(4, 8);
  const g3 = digits.slice(8, 12);
  return g1 === g2 && g2 === g3;
}

export function detectAadhaar(
  text: string,
  segmentId: number
): DetectorResult {
  if (countDigits(text) < 12) {
    return { candidates: [], rejectedCount: 0 };
  }

  const candidates: DetectorResult['candidates'] = [];
  let rejectedCount = 0;

  AADHAAR_CANDIDATE_RE.lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = AADHAAR_CANDIDATE_RE.exec(text)) !== null) {
    const raw = match[0];
    const start = match.index;
    const end = start + raw.length;

    if (!hasDigitBoundary(text, start, end) || isPrecededByPlus(text, start)) {
      continue;
    }

    const digits = raw.replace(/[ -]/g, '');
    const firstDigit = digits.charCodeAt(0) - 48;

    if (firstDigit < 2 || firstDigit > 9) {
      rejectedCount++;
      continue;
    }

    if (allDigitsIdentical(digits) || hasRepeatingFourDigitGroup(digits)) {
      rejectedCount++;
      continue;
    }

    if (!isValidVerhoeff(digits)) {
      rejectedCount++;
      continue;
    }

    candidates.push({
      type: 'AADHAAR',
      segmentId,
      start,
      end,
      raw,
      canonicalKey: digits,
      confidence: 'HIGH',
      validator: 'verhoeff',
    });
  }

  return { candidates, rejectedCount };
}
