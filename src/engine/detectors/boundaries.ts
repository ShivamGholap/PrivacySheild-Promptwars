import { PHONE_CONTEXT_KEYWORDS } from '../config';

export function isDigitChar(ch: string | undefined): boolean {
  if (!ch) return false;
  const code = ch.charCodeAt(0);
  return code >= 48 && code <= 57;
}

export function isAlphaNumChar(ch: string | undefined): boolean {
  if (!ch) return false;
  const code = ch.charCodeAt(0);
  return (
    (code >= 48 && code <= 57) ||
    (code >= 65 && code <= 90) ||
    (code >= 97 && code <= 122)
  );
}

export function hasDigitBoundary(
  text: string,
  start: number,
  end: number
): boolean {
  return !isDigitChar(text[start - 1]) && !isDigitChar(text[end]);
}

export function hasAlnumBoundary(
  text: string,
  start: number,
  end: number
): boolean {
  return !isAlphaNumChar(text[start - 1]) && !isAlphaNumChar(text[end]);
}

export function isPrecededByPlus(text: string, start: number): boolean {
  return start > 0 && text[start - 1] === '+';
}

export function allDigitsIdentical(digits: string): boolean {
  if (digits.length === 0) return true;
  const first = digits[0];
  for (let i = 1; i < digits.length; i++) {
    if (digits[i] !== first) return false;
  }
  return true;
}

export function countDigits(text: string): number {
  let count = 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code >= 48 && code <= 57) count++;
  }
  return count;
}

export function hasNearbyPhoneKeyword(
  text: string,
  start: number,
  end: number
): boolean {
  const windowBefore = text.slice(Math.max(0, start - 20), start).toLowerCase();
  const windowAfter = text.slice(end, Math.min(text.length, end + 20)).toLowerCase();
  const combined = `${windowBefore} ${windowAfter}`;
  return PHONE_CONTEXT_KEYWORDS.some((kw) => combined.includes(kw));
}
