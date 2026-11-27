import { EMAIL_MAX_LENGTH, EMAIL_TLD_DENYLIST } from '../config';
import type { DetectorResult } from '../types';

const EMAIL_CANDIDATE_RE =
  /[A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9.-]{1,253}\.[A-Za-z]{2,24}/g;

function isValidLocalPart(local: string): boolean {
  if (local.length === 0 || local.length > 64) return false;
  if (local.startsWith('.') || local.endsWith('.') || local.includes('..')) {
    return false;
  }
  return true;
}

function isValidDomainLabels(domain: string): { valid: boolean; tld: string } {
  const labels = domain.split('.');
  if (labels.length < 2) return { valid: false, tld: '' };

  for (const label of labels) {
    if (label.length === 0 || label.length > 63) {
      return { valid: false, tld: '' };
    }
    if (label.startsWith('-') || label.endsWith('-')) {
      return { valid: false, tld: '' };
    }
  }

  const tld = (labels[labels.length - 1] ?? '').toLowerCase();
  if (!/^[a-z]{2,24}$/.test(tld)) {
    return { valid: false, tld: '' };
  }

  return { valid: true, tld };
}

export function detectEmails(text: string, segmentId: number): DetectorResult {
  if (!text.includes('@')) {
    return { candidates: [], rejectedCount: 0 };
  }

  const candidates: DetectorResult['candidates'] = [];
  let rejectedCount = 0;

  EMAIL_CANDIDATE_RE.lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = EMAIL_CANDIDATE_RE.exec(text)) !== null) {
    const raw = match[0];
    const start = match.index;
    const end = start + raw.length;

    if (raw.length > EMAIL_MAX_LENGTH) {
      rejectedCount++;
      continue;
    }

    const atIdx = raw.indexOf('@');
    const local = raw.slice(0, atIdx);
    const domain = raw.slice(atIdx + 1);

    if (!isValidLocalPart(local)) {
      rejectedCount++;
      continue;
    }

    const domainCheck = isValidDomainLabels(domain);
    if (!domainCheck.valid) {
      rejectedCount++;
      continue;
    }

    if (EMAIL_TLD_DENYLIST.has(domainCheck.tld)) {
      rejectedCount++;
      continue;
    }

    candidates.push({
      type: 'EMAIL',
      segmentId,
      start,
      end,
      raw,
      canonicalKey: raw.toLowerCase(),
      confidence: 'MEDIUM',
      validator: 'structure',
    });
  }

  return { candidates, rejectedCount };
}
