import type { DetectorResult } from '../types';
import { isAlphaNumChar, isDigitChar } from './boundaries';

const IPV4_CANDIDATE_RE = /\d{1,3}(?:\.\d{1,3}){3}/g;
const IPV6_CANDIDATE_RE = /[0-9A-Fa-f:]{2,45}(?:\.\d{1,3}){0,3}/g;

function isValidIpv4Octet(octet: string): boolean {
  if (octet.length === 0 || octet.length > 3) return false;
  if (octet.length > 1 && octet.startsWith('0')) return false;
  const num = Number(octet);
  return num >= 0 && num <= 255;
}

function hasIpv4Boundary(text: string, start: number, end: number): boolean {
  const prev = text[start - 1];
  const prev2 = text[start - 2];
  if (isDigitChar(prev)) return false;
  if (prev === '.' && isDigitChar(prev2)) return false;

  const next = text[end];
  const next2 = text[end + 1];
  if (isDigitChar(next)) return false;
  if (next === '.' && isDigitChar(next2)) return false;

  return true;
}

function isMacOrTimeLike(raw: string): boolean {
  // MAC address: 6 groups of 2 hex digits
  if (/^(?:[0-9A-Fa-f]{2}:){5}[0-9A-Fa-f]{2}$/.test(raw)) {
    return true;
  }
  // Time-like: hh:mm:ss
  if (/^\d{1,2}:\d{2}:\d{2}$/.test(raw)) {
    return true;
  }
  return false;
}

function isValidIpv6(raw: string): boolean {
  if (!raw.includes(':')) return false;
  if (raw === '::') return false;
  if (isMacOrTimeLike(raw)) return false;
  if (raw.includes(':::')) return false;

  const doubleColonParts = raw.split('::');
  if (doubleColonParts.length > 2) return false;

  let groupCount = 0;
  let hasHexGroup = false;

  const parseSide = (side: string, allowIpv4Tail: boolean): boolean => {
    if (side === '') return true;
    const parts = side.split(':');
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i] ?? '';
      if (part === '') return false;

      if (allowIpv4Tail && i === parts.length - 1 && part.includes('.')) {
        const octets = part.split('.');
        if (octets.length !== 4 || !octets.every(isValidIpv4Octet)) {
          return false;
        }
        groupCount += 2;
      } else {
        if (!/^[0-9A-Fa-f]{1,4}$/.test(part)) {
          return false;
        }
        hasHexGroup = true;
        groupCount += 1;
      }
    }
    return true;
  };

  if (doubleColonParts.length === 2) {
    const left = doubleColonParts[0] ?? '';
    const right = doubleColonParts[1] ?? '';
    if (!parseSide(left, false) || !parseSide(right, true)) {
      return false;
    }
    return groupCount <= 7 && (hasHexGroup || groupCount > 0);
  }

  if (!parseSide(raw, true)) {
    return false;
  }

  return groupCount === 8;
}

export function detectIpAddresses(
  text: string,
  segmentId: number
): DetectorResult {
  const hasDot = text.includes('.');
  const hasColon = text.includes(':');
  if (!hasDot && !hasColon) {
    return { candidates: [], rejectedCount: 0 };
  }

  const candidates: DetectorResult['candidates'] = [];
  let rejectedCount = 0;

  if (hasDot) {
    IPV4_CANDIDATE_RE.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = IPV4_CANDIDATE_RE.exec(text)) !== null) {
      const raw = match[0];
      const start = match.index;
      const end = start + raw.length;

      if (!hasIpv4Boundary(text, start, end)) {
        continue;
      }

      const octets = raw.split('.');
      if (octets.length !== 4 || !octets.every(isValidIpv4Octet)) {
        rejectedCount++;
        continue;
      }

      candidates.push({
        type: 'IP_ADDRESS',
        segmentId,
        start,
        end,
        raw,
        canonicalKey: raw,
        confidence: 'MEDIUM',
        validator: 'structure',
        subtype: 'IPV4',
      });
    }
  }

  if (hasColon) {
    IPV6_CANDIDATE_RE.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = IPV6_CANDIDATE_RE.exec(text)) !== null) {
      let raw = match[0];
      const start = match.index;
      let end = start + raw.length;

      // Trim trailing colon if not ::
      if (raw.endsWith(':') && !raw.endsWith('::')) {
        raw = raw.slice(0, -1);
        end -= 1;
      }

      if (!raw.includes(':')) continue;
      if (isAlphaNumChar(text[start - 1]) || isAlphaNumChar(text[end])) {
        continue;
      }

      if (!isValidIpv6(raw)) {
        continue;
      }

      candidates.push({
        type: 'IP_ADDRESS',
        segmentId,
        start,
        end,
        raw,
        canonicalKey: raw.toLowerCase(),
        confidence: 'MEDIUM',
        validator: 'structure',
        subtype: 'IPV6',
      });
    }
  }

  return { candidates, rejectedCount };
}
