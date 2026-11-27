import type { EntityType, FileThresholds, Options } from '@/state/types';

export const DEFAULT_THRESHOLDS: FileThresholds = {
  virtualPreviewBytes: 200 * 1024, // 200 KB
  largeFileWarningBytes: 2 * 1024 * 1024, // 2 MB
  maxFileSizeBytes: 10 * 1024 * 1024, // 10 MB
};

export const DEFAULT_OPTIONS: Options = {
  mode: 'FULL',
  enabledTypes: {
    EMAIL: true,
    PHONE: true,
    IP_ADDRESS: true,
    PAN: true,
    AADHAAR: true,
    CREDIT_CARD: true,
  },
  labelledFullMask: false,
  requireIssuerPrefix: false, // Optional per spec; Luhn remains mandatory
  strictPhone: false,
  csvFormulaProtection: true,
  preserveFormatMetadata: true,
};

export interface EntityMeta {
  type: EntityType;
  label: string;
  shortLabel: string;
  pseudonymPrefix: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
  chipActiveClass: string;
  barClass: string;
}

export const ENTITY_ORDER: EntityType[] = [
  'EMAIL',
  'PHONE',
  'IP_ADDRESS',
  'PAN',
  'AADHAAR',
  'CREDIT_CARD',
];

export const ENTITY_META: Record<EntityType, EntityMeta> = {
  EMAIL: {
    type: 'EMAIL',
    label: 'Email',
    shortLabel: 'Email',
    pseudonymPrefix: 'EMAIL',
    bgClass: 'entity-bg-email',
    textClass: 'entity-text-email',
    borderClass: 'entity-border-email',
    chipActiveClass: 'entity-chip-email',
    barClass: 'entity-bar-email',
  },
  PHONE: {
    type: 'PHONE',
    label: 'Phone',
    shortLabel: 'Phone',
    pseudonymPrefix: 'PHONE',
    bgClass: 'entity-bg-phone',
    textClass: 'entity-text-phone',
    borderClass: 'entity-border-phone',
    chipActiveClass: 'entity-chip-phone',
    barClass: 'entity-bar-phone',
  },
  IP_ADDRESS: {
    type: 'IP_ADDRESS',
    label: 'IP Address',
    shortLabel: 'IP',
    pseudonymPrefix: 'IP',
    bgClass: 'entity-bg-ip',
    textClass: 'entity-text-ip',
    borderClass: 'entity-border-ip',
    chipActiveClass: 'entity-chip-ip',
    barClass: 'entity-bar-ip',
  },
  PAN: {
    type: 'PAN',
    label: 'Indian PAN',
    shortLabel: 'PAN',
    pseudonymPrefix: 'PAN',
    bgClass: 'entity-bg-pan',
    textClass: 'entity-text-pan',
    borderClass: 'entity-border-pan',
    chipActiveClass: 'entity-chip-pan',
    barClass: 'entity-bar-pan',
  },
  AADHAAR: {
    type: 'AADHAAR',
    label: 'Aadhaar',
    shortLabel: 'Aadhaar',
    pseudonymPrefix: 'AADHAAR',
    bgClass: 'entity-bg-aadhaar',
    textClass: 'entity-text-aadhaar',
    borderClass: 'entity-border-aadhaar',
    chipActiveClass: 'entity-chip-aadhaar',
    barClass: 'entity-bar-aadhaar',
  },
  CREDIT_CARD: {
    type: 'CREDIT_CARD',
    label: 'Credit Card',
    shortLabel: 'Card',
    pseudonymPrefix: 'CARD',
    bgClass: 'entity-bg-card',
    textClass: 'entity-text-card',
    borderClass: 'entity-border-card',
    chipActiveClass: 'entity-chip-card',
    barClass: 'entity-bar-card',
  },
};

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
