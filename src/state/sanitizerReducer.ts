import type {
  AppState,
  AuditEntry,
  DocumentKind,
  DocumentModel,
  EntityType,
  FileThresholds,
  Options,
  RedactResult,
  RedactionMode,
  ScanResult,
  ToastMessage,
} from './types';
import { DEFAULT_OPTIONS, DEFAULT_THRESHOLDS } from '@/lib/config';

export type SanitizerAction =
  | {
      type: 'SET_INPUT';
      payload: {
        text: string;
        kind: DocumentKind;
        fileName: string | null;
        sizeBytes: number;
      };
    }
  | { type: 'SCAN_PROGRESS'; payload: { processed: number; total: number } }
  | {
      type: 'SCAN_SUCCESS';
      payload: {
        document: DocumentModel;
        scan: ScanResult;
        isCsvFallback: boolean;
      };
    }
  | { type: 'REDACT_SUCCESS'; payload: { redaction: RedactResult } }
  | { type: 'WORKER_ERROR'; payload: { message: string } }
  | { type: 'SET_MODE'; payload: RedactionMode }
  | { type: 'TOGGLE_ENTITY_TYPE'; payload: EntityType }
  | { type: 'UPDATE_OPTIONS'; payload: Partial<Options> }
  | { type: 'UPDATE_THRESHOLDS'; payload: Partial<FileThresholds> }
  | { type: 'RESET_SETTINGS' }
  | { type: 'CLEAR_ALL' }
  | { type: 'CLEAR_AUDIT_HISTORY' }
  | { type: 'SHOW_TOAST'; payload: Omit<ToastMessage, 'id'> }
  | { type: 'DISMISS_TOAST' };

export const initialState: AppState = {
  status: 'idle',
  input: {
    kind: 'text',
    text: '',
    fileName: null,
    sizeBytes: 0,
    isVirtualPreview: false,
  },
  options: DEFAULT_OPTIONS,
  thresholds: DEFAULT_THRESHOLDS,
  document: null,
  scan: null,
  redaction: null,
  auditHistory: [],
  progress: null,
  toast: null,
  error: null,
};

function createAuditEntry(
  sourceLabel: string,
  kind: DocumentKind,
  scan: ScanResult,
  mode: RedactionMode
): AuditEntry {
  return {
    id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toLocaleTimeString(),
    sourceLabel,
    kind,
    totalEntities: scan.counts.total,
    redactedCount: 0,
    retainedCount: 0,
    rejectedCount: scan.rejected.total,
    countsByType: {
      EMAIL: scan.counts.EMAIL,
      PHONE: scan.counts.PHONE,
      IP_ADDRESS: scan.counts.IP_ADDRESS,
      PAN: scan.counts.PAN,
      AADHAAR: scan.counts.AADHAAR,
      CREDIT_CARD: scan.counts.CREDIT_CARD,
    },
    mode,
    durationMs: scan.durationMs,
    redactDurationMs: 0,
  };
}

export function sanitizerReducer(
  state: AppState,
  action: SanitizerAction
): AppState {
  switch (action.type) {
    case 'SET_INPUT': {
      const { text, kind, fileName, sizeBytes } = action.payload;
      if (text.trim().length === 0) {
        return {
          ...state,
          status: 'idle',
          input: {
            kind,
            text,
            fileName,
            sizeBytes,
            isVirtualPreview: false,
          },
          document: null,
          scan: null,
          redaction: null,
          progress: null,
          error: null,
        };
      }

      const isVirtualPreview = sizeBytes > state.thresholds.virtualPreviewBytes;
      return {
        ...state,
        status: 'scanning',
        input: {
          kind,
          text,
          fileName,
          sizeBytes,
          isVirtualPreview,
        },
        document: null,
        scan: null,
        redaction: null,
        progress: null,
        error: null,
      };
    }

    case 'SCAN_PROGRESS': {
      return {
        ...state,
        progress: action.payload,
      };
    }

    case 'SCAN_SUCCESS': {
      const { document, scan, isCsvFallback } = action.payload;
      const sourceLabel = state.input.fileName ?? 'Pasted text';
      const entry = createAuditEntry(
        sourceLabel,
        document.kind,
        scan,
        state.options.mode
      );

      return {
        ...state,
        document,
        scan,
        auditHistory: [entry, ...state.auditHistory].slice(0, 20),
        toast: isCsvFallback
          ? {
              id: `toast-${Date.now()}`,
              text: 'CSV parse encountered errors; fell back to plain text mode.',
              tone: 'warning',
            }
          : state.toast,
      };
    }

    case 'REDACT_SUCCESS': {
      const { redaction } = action.payload;
      const updatedHistory =
        state.auditHistory.length > 0 && state.auditHistory[0]
          ? [
              {
                ...state.auditHistory[0],
                redactedCount: redaction.stats.replaced.total,
                retainedCount: redaction.stats.kept.total,
                redactDurationMs: redaction.durationMs,
                mode: state.options.mode,
              },
              ...state.auditHistory.slice(1),
            ]
          : state.auditHistory;

      return {
        ...state,
        status: 'ready',
        redaction,
        auditHistory: updatedHistory,
        progress: null,
        error: null,
      };
    }

    case 'WORKER_ERROR': {
      return {
        ...state,
        status: 'error',
        document: null,
        scan: null,
        redaction: null,
        progress: null,
        error: action.payload.message,
        toast: {
          id: `toast-${Date.now()}`,
          text: action.payload.message,
          tone: 'error',
        },
      };
    }

    case 'SET_MODE': {
      return {
        ...state,
        options: { ...state.options, mode: action.payload },
      };
    }

    case 'TOGGLE_ENTITY_TYPE': {
      const entityType = action.payload;
      return {
        ...state,
        options: {
          ...state.options,
          enabledTypes: {
            ...state.options.enabledTypes,
            [entityType]: !state.options.enabledTypes[entityType],
          },
        },
      };
    }

    case 'UPDATE_OPTIONS': {
      return {
        ...state,
        options: { ...state.options, ...action.payload },
      };
    }

    case 'UPDATE_THRESHOLDS': {
      return {
        ...state,
        thresholds: { ...state.thresholds, ...action.payload },
      };
    }

    case 'RESET_SETTINGS': {
      return {
        ...state,
        options: DEFAULT_OPTIONS,
        thresholds: DEFAULT_THRESHOLDS,
      };
    }

    case 'CLEAR_ALL': {
      return {
        ...state,
        status: 'idle',
        input: {
          kind: 'text',
          text: '',
          fileName: null,
          sizeBytes: 0,
          isVirtualPreview: false,
        },
        document: null,
        scan: null,
        redaction: null,
        progress: null,
        error: null,
        toast: {
          id: `toast-${Date.now()}`,
          text: 'Cleared all workspace content and volatile mappings.',
          tone: 'info',
        },
      };
    }

    case 'CLEAR_AUDIT_HISTORY': {
      return {
        ...state,
        auditHistory: [],
        toast: {
          id: `toast-${Date.now()}`,
          text: 'Session audit history cleared.',
          tone: 'info',
        },
      };
    }

    case 'SHOW_TOAST': {
      return {
        ...state,
        toast: {
          id: `toast-${Date.now()}`,
          ...action.payload,
        },
      };
    }

    case 'DISMISS_TOAST': {
      return { ...state, toast: null };
    }

    default:
      return state;
  }
}
