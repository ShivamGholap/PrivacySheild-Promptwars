import { ENTITY_META } from '@/lib/config';
import type { EntityType, PartialMaskConfig } from '../types';

export const DEFAULT_PARTIAL_MASK_CONFIG: PartialMaskConfig = {
  emailVisibleLocalChars: 1,
  phoneVisibleDigits: 4,
  ipv4VisibleOctets: 2,
  ipv6VisibleHextets: 1,
  panVisibleTrailingChars: 4,
  aadhaarVisibleDigits: 4,
  cardVisibleDigits: 4,
};

/**
 * Formats a full redaction token, optionally including the entity prefix.
 */
export function formatFullMask(type: EntityType, labelled: boolean): string {
  if (!labelled) {
    return '[REDACTED]';
  }
  return `[REDACTED:${ENTITY_META[type].pseudonymPrefix}]`;
}

/**
 * Masks all ASCII digits except the trailing `visibleDigits` with 'X',
 * preserving non-digit separators such as '+', '-', spaces, and parentheses.
 */
function maskDigitsPreserveSeparators(
  raw: string,
  visibleDigits: number
): string {
  const digitPositions: number[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i];
    if (ch !== undefined && ch >= '0' && ch <= '9') {
      digitPositions.push(i);
    }
  }

  const totalDigits = digitPositions.length;
  if (totalDigits === 0) {
    return 'X'.repeat(raw.length);
  }

  const keepFrom =
    visibleDigits > 0 && totalDigits > visibleDigits
      ? totalDigits - visibleDigits
      : totalDigits;

  const maskedIndices = new Set(digitPositions.slice(0, keepFrom));
  let out = '';
  for (let i = 0; i < raw.length; i += 1) {
    out += maskedIndices.has(i) ? 'X' : raw[i];
  }
  return out;
}

function maskEmail(raw: string, visibleLocalChars: number): string {
  const atIdx = raw.indexOf('@');
  if (atIdx <= 0) {
    return '***';
  }
  const local = raw.slice(0, atIdx);
  const domain = raw.slice(atIdx + 1);
  const clampedVisible = Math.max(0, Math.min(visibleLocalChars, local.length));
  return `${local.slice(0, clampedVisible)}***@${domain}`;
}

function maskIpAddress(
  raw: string,
  ipv4VisibleOctets: number,
  ipv6VisibleHextets: number
): string {
  if (raw.includes(':')) {
    const parts = raw.split(':');
    const keepCount = Math.max(1, ipv6VisibleHextets);
    let nonEmptySeen = 0;
    return parts
      .map((part) => {
        if (part.length === 0) return '';
        nonEmptySeen += 1;
        if (nonEmptySeen <= keepCount) return part;
        return part.length === 1 ? 'X' : 'XXXX';
      })
      .join(':');
  }

  const octets = raw.split('.');
  if (octets.length === 4) {
    const keepCount = Math.max(0, Math.min(3, ipv4VisibleOctets));
    return octets
      .map((oct, idx) => (idx < keepCount ? oct : 'X'))
      .join('.');
  }

  return 'X.X.X.X';
}

function maskTrailingChars(raw: string, visibleTrailing: number): string {
  if (raw.length <= visibleTrailing || visibleTrailing <= 0) {
    return 'X'.repeat(raw.length);
  }
  const maskLen = raw.length - visibleTrailing;
  return `${'X'.repeat(maskLen)}${raw.slice(maskLen)}`;
}

/**
 * Formats a category-appropriate partial mask that preserves useful context
 * without exposing unnecessary sensitive characters.
 */
export function formatPartialMask(
  type: EntityType,
  raw: string,
  overrides?: Partial<PartialMaskConfig>
): string {
  const config: PartialMaskConfig = {
    ...DEFAULT_PARTIAL_MASK_CONFIG,
    ...overrides,
  };

  switch (type) {
    case 'EMAIL':
      return maskEmail(raw, config.emailVisibleLocalChars);
    case 'PHONE':
      return maskDigitsPreserveSeparators(raw, config.phoneVisibleDigits);
    case 'IP_ADDRESS':
      return maskIpAddress(
        raw,
        config.ipv4VisibleOctets,
        config.ipv6VisibleHextets
      );
    case 'PAN':
      return maskTrailingChars(raw, config.panVisibleTrailingChars);
    case 'AADHAAR':
      return maskDigitsPreserveSeparators(raw, config.aadhaarVisibleDigits);
    case 'CREDIT_CARD':
      return maskDigitsPreserveSeparators(raw, config.cardVisibleDigits);
  }
}
