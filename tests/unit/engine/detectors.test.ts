import { describe, it, expect } from 'vitest';
import { detectEmails } from '../../../src/engine/detectors/email';
import { detectPhones } from '../../../src/engine/detectors/phone';
import { detectIpAddresses } from '../../../src/engine/detectors/ip';
import { detectPan } from '../../../src/engine/detectors/pan';
import { detectAadhaar } from '../../../src/engine/detectors/aadhaar';
import { detectCreditCards } from '../../../src/engine/detectors/creditCard';
import { DEFAULT_SCAN_OPTIONS } from '../../../src/engine/config';

describe('Detectors (Positives & Decoys)', () => {
  describe('EMAIL', () => {
    it('detects valid emails and normalizes canonicalKey', () => {
      const res = detectEmails(
        'Mail <jane.doe@example.com>, "a+tag@sub.domain.co.in", UPPER@EXAMPLE.COM',
        0
      );
      expect(res.candidates.map((c) => c.canonicalKey)).toEqual([
        'jane.doe@example.com',
        'a+tag@sub.domain.co.in',
        'upper@example.com',
      ]);
    });

    it('rejects asset extensions and malformed addresses', () => {
      const res = detectEmails(
        'icon@2x.png a..b@x.com @x.com user@ user@domain user@-bad.com',
        0
      );
      expect(res.candidates).toHaveLength(0);
      expect(res.rejectedCount).toBeGreaterThanOrEqual(1);
    });
  });

  describe('PHONE', () => {
    it('detects Indian, North American, and International formats', () => {
      const res = detectPhones(
        'IN: +91 98765 43210, 098765-43210, 9876543210 | US: +1 (415) 555-0132, 415-555-0132 | UK: +44 20 7946 0958',
        0,
        DEFAULT_SCAN_OPTIONS
      );
      expect(res.candidates).toHaveLength(6);
      expect(res.candidates[0]?.canonicalKey).toBe('9876543210');
      expect(res.candidates[1]?.canonicalKey).toBe('9876543210');
      expect(res.candidates[2]?.canonicalKey).toBe('9876543210');
    });

    it('rejects identical digits, short numbers, invalid Indian start, and enforces strictPhone', () => {
      const decoy = detectPhones(
        '0000000000 1234567 5876543210 1239876543210',
        0,
        DEFAULT_SCAN_OPTIONS
      );
      expect(decoy.candidates).toHaveLength(0);

      const strictOff = detectPhones('Order 9876543210', 0, {
        ...DEFAULT_SCAN_OPTIONS,
        strictPhone: false,
      });
      expect(strictOff.candidates).toHaveLength(1);
      expect(strictOff.candidates[0]?.confidence).toBe('LOW');

      const strictOn = detectPhones('Order 9876543210', 0, {
        ...DEFAULT_SCAN_OPTIONS,
        strictPhone: true,
      });
      expect(strictOn.candidates).toHaveLength(0);

      const strictWithKeyword = detectPhones('Phone: 9876543210', 0, {
        ...DEFAULT_SCAN_OPTIONS,
        strictPhone: true,
      });
      expect(strictWithKeyword.candidates).toHaveLength(1);
      expect(strictWithKeyword.candidates[0]?.confidence).toBe('MEDIUM');
    });
  });

  describe('IP_ADDRESS', () => {
    it('detects IPv4 and IPv6 addresses', () => {
      const res = detectIpAddresses(
        'Hosts: 192.168.1.10, 10.0.0.255, 8.8.8.8, 2001:db8::1, ::1, fe80::1ff:fe23:4567:890a',
        0
      );
      expect(res.candidates).toHaveLength(6);
    });

    it('rejects invalid octets, leading zeros, 5-part versions, MACs, times, and std::vector', () => {
      const res = detectIpAddresses(
        '999.1.1.1 256.0.0.1 192.168.01.1 1.2.3.4.5 std::vector aa:bb:cc:dd:ee:ff 12:30:45',
        0
      );
      expect(res.candidates).toHaveLength(0);
      expect(res.rejectedCount).toBe(3); // 999.1.1.1, 256.0.0.1, 192.168.01.1
    });
  });

  describe('PAN', () => {
    it('detects uppercase (MEDIUM) and lowercase (LOW) PANs', () => {
      const res = detectPan('PANs: ABCPE1234F and abcpe1234f', 0);
      expect(res.candidates).toHaveLength(2);
      expect(res.candidates[0]?.confidence).toBe('MEDIUM');
      expect(res.candidates[1]?.confidence).toBe('LOW');
      expect(res.candidates[1]?.canonicalKey).toBe('ABCPE1234F');
    });

    it('rejects bad holder letters and non-standalone tokens', () => {
      const res = detectPan(
        'ABCXE1234F ABCPE12345 ABCPE1234FG 1ABCPE1234F',
        0
      );
      expect(res.candidates).toHaveLength(0);
      expect(res.rejectedCount).toBe(1); // ABCXE1234F
    });
  });

  describe('AADHAAR', () => {
    it('detects valid grouped and contiguous Aadhaar numbers', () => {
      const res = detectAadhaar(
        'IDs: 2345 6789 0124, 4987-6543-2102, 312345678909',
        0
      );
      expect(res.candidates).toHaveLength(3);
      expect(res.candidates[0]?.confidence).toBe('HIGH');
    });

    it('rejects checksum failures, leading 0/1, + prefix, mixed separators, and 13-digit runs', () => {
      const res = detectAadhaar(
        '2345 6789 0125 1234 5678 9012 +234567890124 2345 6789-0124 1234567890124',
        0
      );
      expect(res.candidates).toHaveLength(0);
      expect(res.rejectedCount).toBe(2); // checksum fail + starts with 1
    });
  });

  describe('CREDIT_CARD', () => {
    it('detects Luhn-valid cards across brands', () => {
      const res = detectCreditCards(
        '4111 1111 1111 1111, 4111-1111-1111-1111, 5555555555554444, 3782 822463 10005, 6011 1111 1111 1117',
        0,
        DEFAULT_SCAN_OPTIONS
      );
      expect(res.candidates).toHaveLength(5);
    });

    it('rejects Luhn failures and all-zero decoys; enforces optional requireIssuerPrefix', () => {
      const res = detectCreditCards(
        '4111 1111 1111 1112 0000 0000 0000 0000',
        0,
        DEFAULT_SCAN_OPTIONS
      );
      expect(res.candidates).toHaveLength(0);
      expect(res.rejectedCount).toBe(2);

      // Unknown issuer Luhn-valid card: 9999999999999991 -> let's compute valid Luhn with prefix 9999:
      // 9999000000000003: let's check 16 digits: 9 9 9 9 0... -> sum = 9*2-9 + 9 + 9*2-9 + 9 = 9+9+9+9 = 36 -> +4 = 40 -> 9999000000000004
      const unknownIssuerOptional = detectCreditCards(
        '9999 0000 0000 0004',
        0,
        { ...DEFAULT_SCAN_OPTIONS, requireIssuerPrefix: false }
      );
      expect(unknownIssuerOptional.candidates).toHaveLength(1);

      const unknownIssuerStrict = detectCreditCards(
        '9999 0000 0000 0004',
        0,
        { ...DEFAULT_SCAN_OPTIONS, requireIssuerPrefix: true }
      );
      expect(unknownIssuerStrict.candidates).toHaveLength(0);
      expect(unknownIssuerStrict.rejectedCount).toBe(1);
    });
  });
});
