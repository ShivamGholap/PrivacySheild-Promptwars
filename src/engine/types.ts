import type {
  ConfidenceLevel,
  DocumentKind,
  DocumentModel,
  Entity,
  EntityCountMap,
  EntityType,
  Options,
  PseudonymMappingEntry,
  RedactResult,
  RedactedSegment,
  RedactionMode,
  ReplacementSpan,
  ScanResult,
  Segment,
} from '@/state/types';

export type {
  ConfidenceLevel,
  DocumentKind,
  DocumentModel,
  Entity,
  EntityCountMap,
  EntityType,
  Options,
  PseudonymMappingEntry,
  RedactResult,
  RedactedSegment,
  RedactionMode,
  ReplacementSpan,
  ScanResult,
  Segment,
};

export interface CandidateEntity {
  type: EntityType;
  segmentId: number;
  start: number;
  end: number;
  raw: string;
  canonicalKey: string;
  confidence: ConfidenceLevel;
  validator: Entity['validator'];
  subtype?: string;
}

export interface DetectorResult {
  candidates: CandidateEntity[];
  rejectedCount: number;
}

export interface ScanOptions {
  requireIssuerPrefix: boolean;
  strictPhone: boolean;
}

export interface PartialMaskConfig {
  emailVisibleLocalChars: number;
  phoneVisibleDigits: number;
  ipv4VisibleOctets: number;
  ipv6VisibleHextets: number;
  panVisibleTrailingChars: number;
  aadhaarVisibleDigits: number;
  cardVisibleDigits: number;
}
