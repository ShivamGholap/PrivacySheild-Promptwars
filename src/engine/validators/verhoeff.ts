// Standard Verhoeff dihedral group D5 multiplication table
const D_TABLE: readonly (readonly number[])[] = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 2, 3, 4, 0, 6, 7, 8, 9, 5],
  [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
  [3, 4, 0, 1, 2, 8, 9, 5, 6, 7],
  [4, 0, 1, 2, 3, 9, 5, 6, 7, 8],
  [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
  [6, 5, 9, 8, 7, 1, 0, 4, 3, 2],
  [7, 6, 5, 9, 8, 2, 1, 0, 4, 3],
  [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
  [9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
];

// Standard Verhoeff permutation table
const P_TABLE: readonly (readonly number[])[] = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 5, 7, 6, 2, 8, 3, 0, 9, 4],
  [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
  [8, 9, 1, 6, 0, 4, 3, 5, 2, 7],
  [9, 4, 5, 3, 1, 2, 6, 8, 7, 0],
  [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
  [2, 7, 9, 3, 8, 0, 6, 4, 1, 5],
  [7, 0, 4, 6, 9, 1, 3, 2, 5, 8],
];

/**
 * Validates a 12-digit string using the Verhoeff dihedral-group checksum.
 *
 * Note: Verhoeff validation verifies mathematical checksum conformity only;
 * it does not prove that an Aadhaar number is genuine, issued, or active.
 */
export function isValidVerhoeff(digits: string): boolean {
  if (digits.length === 0 || !/^\d+$/.test(digits)) {
    return false;
  }

  let c = 0;
  const len = digits.length;

  for (let i = 0; i < len; i++) {
    const digit = digits.charCodeAt(len - 1 - i) - 48;
    const pRow = P_TABLE[i % 8];
    const dRow = D_TABLE[c];
    if (!pRow || !dRow) return false;
    const pVal = pRow[digit];
    if (pVal === undefined) return false;
    const nextC = dRow[pVal];
    if (nextC === undefined) return false;
    c = nextC;
  }

  return c === 0;
}
