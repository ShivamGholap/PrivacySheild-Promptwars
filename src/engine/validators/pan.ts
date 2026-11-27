import { PAN_HOLDER_TYPES } from '../config';

export interface PanValidationResult {
  matchesFormat: boolean;
  validHolderType: boolean;
}

/**
 * Validates Indian PAN structure: AAAAA9999A (5 letters, 4 digits, 1 letter)
 * and checks whether the 4th character is a valid holder-type code.
 *
 * Note: Structural validation verifies format conformity only;
 * it does not prove that a PAN is registered or active.
 */
export function validatePanStructure(candidate: string): PanValidationResult {
  const upper = candidate.toUpperCase();
  if (!/^[A-Z]{5}\d{4}[A-Z]$/.test(upper)) {
    return { matchesFormat: false, validHolderType: false };
  }

  const holderChar = upper[3] ?? '';
  return {
    matchesFormat: true,
    validHolderType: PAN_HOLDER_TYPES.has(holderChar),
  };
}
