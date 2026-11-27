export type EntityType =
  | 'EMAIL'
  | 'PHONE'
  | 'IP_ADDRESS'
  | 'PAN'
  | 'AADHAAR'
  | 'CREDIT_CARD';

export type RedactionMode = 'FULL' | 'PARTIAL' | 'PSEUDONYM';

export type ConfidenceLevel = 'HIGH' | 'MEDIUM' | 'LOW';

export type DocumentKind = 'text' | 'csv';

export interface Segment {
  id: number;
  text: string;
  row: number;
  col: number | null;
}

export interface DocumentModel {
  kind: DocumentKind;
  segments: Segment[];
  eol: '\n' | '\r\n';
  trailingNewline: boolean;
  hadBom: boolean;
  csvMeta?: {
    delimiter: string;
    rowCount: number;
    colCount: number;
  };
}

export interface Entity {
  id: string;
  type: EntityType;
  segmentId: number;
  start: number;
  end: number;
  raw: string;
  canonicalKey: string;
  confidence: ConfidenceLevel;
  validator: 'luhn' | 'verhoeff' | 'structure' | 'heuristic';
  subtype?: string;
}

export type EntityCountMap = Record<EntityType, number> & { total: number };

export interface ScanResult {
  entities: Entity[];
  counts: EntityCountMap;
  rejected: EntityCountMap;
  durationMs: number;
  segmentCount: number;
  isMocked: boolean;
}

export interface ReplacementSpan {
  start: number;
  end: number;
  entityId: string;
  type: EntityType;
}

export interface RedactedSegment {
  segmentId: number;
  row: number;
  col: number | null;
  text: string;
  spans: ReplacementSpan[];
  changed: boolean;
}

export interface PseudonymMappingEntry {
  placeholder: string;
  type: EntityType;
  canonicalKey: string;
  maskedPreview: string;
  occurrences: number;
}

export interface RedactResult {
  rows: RedactedSegment[];
  outputText: string;
  mapping: PseudonymMappingEntry[];
  stats: {
    replaced: EntityCountMap;
    kept: EntityCountMap;
  };
  durationMs: number;
}

export interface Options {
  mode: RedactionMode;
  enabledTypes: Record<EntityType, boolean>;
  labelledFullMask: boolean;
  requireIssuerPrefix: boolean;
  strictPhone: boolean;
  csvFormulaProtection: boolean;
  preserveFormatMetadata: boolean;
}

export interface FileThresholds {
  virtualPreviewBytes: number;
  largeFileWarningBytes: number;
  maxFileSizeBytes: number;
}

export interface AuditEntry {
  id: string;
  timestamp: string;
  sourceLabel: string;
  kind: DocumentKind;
  totalEntities: number;
  redactedCount: number;
  retainedCount: number;
  rejectedCount: number;
  countsByType: Record<EntityType, number>;
  mode: RedactionMode;
  durationMs: number;
  redactDurationMs: number;
}

export type AppStatus = 'idle' | 'scanning' | 'ready' | 'error';

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'info' | 'success' | 'warning' | 'error';
}

export interface AppState {
  status: AppStatus;
  input: {
    kind: DocumentKind;
    text: string;
    fileName: string | null;
    sizeBytes: number;
    isVirtualPreview: boolean;
  };
  options: Options;
  thresholds: FileThresholds;
  document: DocumentModel | null;
  scan: ScanResult | null;
  redaction: RedactResult | null;
  auditHistory: AuditEntry[];
  progress: { processed: number; total: number } | null;
  toast: ToastMessage | null;
  error: string | null;
}
