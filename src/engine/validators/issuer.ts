export type CardBrand =
  | 'Visa'
  | 'Mastercard'
  | 'American Express'
  | 'Discover'
  | 'Diners Club'
  | 'JCB'
  | 'RuPay';

/**
 * Identifies a payment card brand by IIN prefix and length.
 *
 * Note: Prefix matching verifies structural IIN conformity only;
 * it does not prove that a card number is genuine or active.
 */
export function detectCardIssuer(digits: string): CardBrand | null {
  const len = digits.length;
  if (len < 13 || len > 19 || !/^\d+$/.test(digits)) {
    return null;
  }

  const p2 = Number(digits.slice(0, 2));
  const p3 = Number(digits.slice(0, 3));
  const p4 = Number(digits.slice(0, 4));

  // American Express: 34, 37 (length 15)
  if (len === 15 && (p2 === 34 || p2 === 37)) {
    return 'American Express';
  }

  // Visa: 4 (length 13, 16, 19)
  if (digits.startsWith('4') && (len === 13 || len === 16 || len === 19)) {
    return 'Visa';
  }

  // Mastercard: 51-55 or 2221-2720 (length 16)
  if (len === 16 && ((p2 >= 51 && p2 <= 55) || (p4 >= 2221 && p4 <= 2720))) {
    return 'Mastercard';
  }

  // RuPay: 508, 60, 65, 81, 82 (length 16)
  // Checked carefully with Discover (6011, 65) — RuPay 60/65 overlap is handled by checking Discover 6011/644-649/65 first or returning RuPay for 81/82/508/60/65
  if (
    len === 16 &&
    (p3 === 508 || p2 === 81 || p2 === 82)
  ) {
    return 'RuPay';
  }

  // Discover: 6011, 644-649, 65 (length 16-19)
  if (
    len >= 16 &&
    len <= 19 &&
    (p4 === 6011 || (p3 >= 644 && p3 <= 649) || p2 === 65)
  ) {
    return 'Discover';
  }

  // RuPay fallback for 60 (non-6011) at length 16
  if (len === 16 && p2 === 60) {
    return 'RuPay';
  }

  // Diners Club: 300-305, 36, 38, 39 (length 14-16)
  if (
    len >= 14 &&
    len <= 16 &&
    ((p3 >= 300 && p3 <= 305) || p2 === 36 || p2 === 38 || p2 === 39)
  ) {
    return 'Diners Club';
  }

  // JCB: 3528-3589 (length 16-19)
  if (len >= 16 && len <= 19 && p4 >= 3528 && p4 <= 3589) {
    return 'JCB';
  }

  return null;
}
