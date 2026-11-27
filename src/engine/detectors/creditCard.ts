import type { DetectorResult, ScanOptions } from '../types';
import { isValidLuhn } from '../validators/luhn';
import { detectCardIssuer } from '../validators/issuer';
import {
  allDigitsIdentical,
  countDigits,
  hasDigitBoundary,
  isPrecededByPlus,
} from './boundaries';

const CARD_CANDIDATE_RE =
  /\d{13,19}|\d{4}(?:[ -]\d{4}){2,3}(?:[ -]\d{1,3}(?!\d))?|\d{4}[ -]\d{6}[ -]\d{5}/g;

function hasUniformSeparator(raw: string): boolean {
  const hasSpace = raw.includes(' ');
  const hasHyphen = raw.includes('-');
  return !(hasSpace && hasHyphen);
}

export function detectCreditCards(
  text: string,
  segmentId: number,
  options: ScanOptions
): DetectorResult {
  if (countDigits(text) < 13) {
    return { candidates: [], rejectedCount: 0 };
  }

  const candidates: DetectorResult['candidates'] = [];
  let rejectedCount = 0;

  CARD_CANDIDATE_RE.lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = CARD_CANDIDATE_RE.exec(text)) !== null) {
    const raw = match[0];
    const start = match.index;
    const end = start + raw.length;

    if (!hasUniformSeparator(raw)) {
      continue;
    }

    const digits = raw.replace(/[ -]/g, '');
    if (digits.length < 13 || digits.length > 19) {
      continue;
    }

    if (!hasDigitBoundary(text, start, end) || isPrecededByPlus(text, start)) {
      continue;
    }

    if (allDigitsIdentical(digits)) {
      rejectedCount++;
      continue;
    }

    if (!isValidLuhn(digits)) {
      rejectedCount++;
      continue;
    }

    const issuer = detectCardIssuer(digits);
    if (options.requireIssuerPrefix && !issuer) {
      rejectedCount++;
      continue;
    }

    candidates.push({
      type: 'CREDIT_CARD',
      segmentId,
      start,
      end,
      raw,
      canonicalKey: digits,
      confidence: 'HIGH',
      validator: 'luhn',
      subtype: issuer ?? undefined,
    });
  }

  return { candidates, rejectedCount };
}
