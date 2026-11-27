import type { EntityType, ScanOptions } from './types';

/**
 * Overlap resolution priority order (highest to lowest).
 */
export const ENTITY_PRIORITY: Record<EntityType, number> = {
  CREDIT_CARD: 6,
  AADHAAR: 5,
  PAN: 4,
  EMAIL: 3,
  IP_ADDRESS: 2,
  PHONE: 1,
};

export const DEFAULT_SCAN_OPTIONS: ScanOptions = {
  requireIssuerPrefix: false, // Optional per spec; Luhn remains mandatory
  strictPhone: false,
};

export const SEGMENT_MAX_LENGTH = 100_000;
export const WINDOW_SIZE = 10_000;
export const WINDOW_OVERLAP = 100;

export const EMAIL_MAX_LENGTH = 254;
export const EMAIL_TLD_DENYLIST = new Set([
  'png',
  'jpg',
  'jpeg',
  'gif',
  'svg',
  'webp',
  'css',
  'js',
]);

export const PAN_HOLDER_TYPES = new Set([
  'P',
  'C',
  'H',
  'F',
  'A',
  'T',
  'B',
  'L',
  'J',
  'G',
]);

export const PHONE_CONTEXT_KEYWORDS = [
  'phone',
  'mobile',
  'tel',
  'call',
  'contact',
  'whatsapp',
  'ph',
];
