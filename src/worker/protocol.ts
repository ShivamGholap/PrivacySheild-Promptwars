import type {
  DocumentKind,
  DocumentModel,
  Options,
  RedactResult,
  ScanOptions,
  ScanResult,
} from '@/engine/types';

export type WorkerErrorCode =
  | 'PARSE_ERROR'
  | 'NO_DOCUMENT'
  | 'TOO_LARGE'
  | 'INTERNAL';

export type WorkerRequest =
  | {
      type: 'SCAN_REQUEST';
      requestId: number;
      source: DocumentKind;
      content: string;
      options: Options;
      scanOptions: ScanOptions;
    }
  | {
      type: 'REDACT_REQUEST';
      requestId: number;
      options: Options;
    }
  | {
      type: 'CANCEL';
      requestId: number;
    }
  | {
      type: 'CLEAR';
    };

export type WorkerResponse =
  | {
      type: 'PROGRESS';
      requestId: number;
      processed: number;
      total: number;
    }
  | {
      type: 'SCAN_RESULT';
      requestId: number;
      document: DocumentModel;
      scan: ScanResult;
      isCsvFallback: boolean;
    }
  | {
      type: 'REDACT_RESULT';
      requestId: number;
      redaction: RedactResult;
    }
  | {
      type: 'ERROR';
      requestId: number;
      code: WorkerErrorCode;
      message: string;
    };
