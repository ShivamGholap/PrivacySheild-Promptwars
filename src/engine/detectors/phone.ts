import type { ConfidenceLevel, DetectorResult, ScanOptions } from '../types';
import {
  allDigitsIdentical,
  countDigits,
  hasDigitBoundary,
  hasNearbyPhoneKeyword,
} from './boundaries';

// Disjoint linear-time candidate pattern
const PHONE_CANDIDATE_RE =
  /\+?(?:\(\d{2,4}\)|\d+)(?:[ .-](?:\(\d{2,4}\)|\d+))*/g;

function normalizePhoneCanonical(
  raw: string,
  digits: string,
  family: 'IN' | 'NA' | 'INTL'
): string {
  if (family === 'IN') {
    return digits.slice(-10);
  }
  if (family === 'NA' && digits.length === 11 && digits.startsWith('1')) {
    return digits.slice(1);
  }
  return raw.startsWith('+') ? `+${digits}` : digits;
}

function classifyPhone(
  raw: string,
  digits: string
): { family: 'IN' | 'NA' | 'INTL'; hasFormatCue: boolean } | null {
  if (digits.length < 10 || digits.length > 15) {
    return null;
  }

  // Indian mobile family: optional +91, 91, or 0 + 10 digits starting 6-9
  const indianBare = /^[6-9]\d{9}$/.test(digits);
  const indianWithZero = /^0[6-9]\d{9}$/.test(digits);
  const indianWithCC = /^91[6-9]\d{9}$/.test(digits);

  if (
    (indianBare && !raw.startsWith('+')) ||
    (indianWithZero && !raw.startsWith('+')) ||
    indianWithCC
  ) {
    const hasSeparators = /[ -]/.test(raw) || raw.startsWith('+');
    // Check allowed separators for Indian: spaces or hyphens only (no dots)
    if (!raw.includes('.') && !/[()]/.test(raw)) {
      return { family: 'IN', hasFormatCue: hasSeparators };
    }
  }

  // North American family: optional +1/1 + NXX-NXX-XXXX (area & exchange 2-9)
  const naDigits =
    digits.length === 11 && digits.startsWith('1') ? digits.slice(1) : digits;
  if (
    naDigits.length === 10 &&
    /^[2-9]\d{2}[2-9]\d{6}$/.test(naDigits) &&
    (/[(). -]/.test(raw) || raw.startsWith('+1'))
  ) {
    return { family: 'NA', hasFormatCue: true };
  }

  // International E.164-like: must start with '+'
  if (raw.startsWith('+') && !raw.includes('.') && !/[()]/.test(raw)) {
    return { family: 'INTL', hasFormatCue: true };
  }

  return null;
}

export function detectPhones(
  text: string,
  segmentId: number,
  options: ScanOptions
): DetectorResult {
  if (countDigits(text) < 10) {
    return { candidates: [], rejectedCount: 0 };
  }

  const candidates: DetectorResult['candidates'] = [];
  const rejectedCount = 0;

  PHONE_CANDIDATE_RE.lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = PHONE_CANDIDATE_RE.exec(text)) !== null) {
    const raw = match[0];
    const start = match.index;
    const end = start + raw.length;

    if (!hasDigitBoundary(text, start, end)) {
      continue;
    }

    const digits = raw.replace(/\D/g, '');
    if (digits.length < 10 || digits.length > 15) {
      continue;
    }

    if (allDigitsIdentical(digits)) {
      continue;
    }

    const classification = classifyPhone(raw, digits);
    if (!classification) {
      continue;
    }

    const hasKeyword = hasNearbyPhoneKeyword(text, start, end);
    const confidence: ConfidenceLevel =
      classification.hasFormatCue || hasKeyword ? 'MEDIUM' : 'LOW';

    if (options.strictPhone && confidence === 'LOW') {
      continue;
    }

    candidates.push({
      type: 'PHONE',
      segmentId,
      start,
      end,
      raw,
      canonicalKey: normalizePhoneCanonical(
        raw,
        digits,
        classification.family
      ),
      confidence,
      validator: 'heuristic',
      subtype: classification.family,
    });
  }

  return { candidates, rejectedCount };
}
