import { describe, it, expect } from 'vitest';
import { isValidLuhn } from '../../../src/engine/validators/luhn';
import { isValidVerhoeff } from '../../../src/engine/validators/verhoeff';
import { detectCardIssuer } from '../../../src/engine/validators/issuer';
import { validatePanStructure } from '../../../src/engine/validators/pan';

describe('Validators (Synthetic Test Vectors)', () => {
  describe('Luhn validator', () => {
    it('accepts valid synthetic card numbers', () => {
      expect(isValidLuhn('4111111111111111')).toBe(true);
      expect(isValidLuhn('5555555555554444')).toBe(true);
      expect(isValidLuhn('378282246310005')).toBe(true);
      expect(isValidLuhn('6011111111111117')).toBe(true);
    });

    it('rejects off-by-one, empty, and non-digit inputs', () => {
      expect(isValidLuhn('4111111111111112')).toBe(false);
      expect(isValidLuhn('5555555555554445')).toBe(false);
      expect(isValidLuhn('')).toBe(false);
      expect(isValidLuhn('411111111111111a')).toBe(false);
      expect(isValidLuhn('123456789012')).toBe(false); // < 13 digits
    });
  });

  describe('Verhoeff validator', () => {
    const validVectors = ['234567890124', '498765432102', '312345678909'];

    it('accepts valid Verhoeff vectors', () => {
      for (const v of validVectors) {
        expect(isValidVerhoeff(v)).toBe(true);
      }
    });

    it('rejects any single-digit mutation on valid vectors', () => {
      for (const v of validVectors) {
        for (let pos = 0; pos < v.length; pos++) {
          const origDigit = Number(v[pos]);
          const mutatedDigit = (origDigit + 1) % 10;
          const mutated =
            v.slice(0, pos) + String(mutatedDigit) + v.slice(pos + 1);
          expect(isValidVerhoeff(mutated)).toBe(false);
        }
      }
    });

    it('rejects adjacent digit transpositions', () => {
      const v = '234567890124';
      const transposed = v.charAt(0) + v.charAt(2) + v.charAt(1) + v.slice(3);
      expect(isValidVerhoeff(transposed)).toBe(false);
    });
  });

  describe('Issuer prefix validator', () => {
    it('identifies brand prefixes and enforces length boundaries', () => {
      expect(detectCardIssuer('4111111111111111')).toBe('Visa');
      expect(detectCardIssuer('5555555555554444')).toBe('Mastercard');
      expect(detectCardIssuer('2221000000000009')).toBe('Mastercard');
      expect(detectCardIssuer('2720999999999999')).toBe('Mastercard');
      expect(detectCardIssuer('2220000000000000')).toBeNull();
      expect(detectCardIssuer('2721000000000000')).toBeNull();
      expect(detectCardIssuer('378282246310005')).toBe('American Express');
      expect(detectCardIssuer('3782822463100051')).toBeNull(); // Amex length 16 invalid
      expect(detectCardIssuer('6011111111111117')).toBe('Discover');
      expect(detectCardIssuer('8100000000000001')).toBe('RuPay');
    });
  });

  describe('PAN structural validator', () => {
    it('validates format and 4th-character holder codes', () => {
      expect(validatePanStructure('ABCPE1234F')).toEqual({
        matchesFormat: true,
        validHolderType: true,
      });
      expect(validatePanStructure('ABCXE1234F')).toEqual({
        matchesFormat: true,
        validHolderType: false,
      });
      expect(validatePanStructure('ABCPE12345')).toEqual({
        matchesFormat: false,
        validHolderType: false,
      });
    });
  });
});
