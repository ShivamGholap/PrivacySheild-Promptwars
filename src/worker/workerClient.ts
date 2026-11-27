import type {
  DocumentKind,
  DocumentModel,
  Options,
  RedactResult,
  ScanOptions,
  ScanResult,
} from '@/engine/types';
import { createWorkerHandler, type WorkerHandler } from './handler';
import type { WorkerErrorCode, WorkerRequest, WorkerResponse } from './protocol';

export interface WorkerClientCallbacks {
  onProgress?: (processed: number, total: number, requestId: number) => void;
  onScanResult: (
    document: DocumentModel,
    scan: ScanResult,
    isCsvFallback: boolean,
    requestId: number
  ) => void;
  onRedactResult: (redaction: RedactResult, requestId: number) => void;
  onError: (code: WorkerErrorCode, message: string, requestId: number) => void;
}

export interface WorkerClientOptions {
  useWorker?: boolean;
  watchdogMs?: number;
}

export interface WorkerClient {
  scan: (
    source: DocumentKind,
    content: string,
    options: Options,
    scanOptions: ScanOptions
  ) => number;
  redact: (options: Options) => number;
  cancel: (requestId: number) => void;
  clear: () => void;
  terminate: () => void;
}

/**
 * Main-thread client for the PrivacyShield Web Worker.
 * - Filters stale responses using monotonically increasing requestIds.
 * - Automatically cancels superseded scans.
 * - Runs a watchdog timer to recover from hung worker threads.
 * - Falls back to in-process async handler when `Worker` is unavailable (e.g. jsdom).
 */
export function createWorkerClient(
  callbacks: WorkerClientCallbacks,
  clientOptions: WorkerClientOptions = {}
): WorkerClient {
  const useWebWorker =
    (clientOptions.useWorker ?? typeof Worker !== 'undefined');
  const watchdogMs = clientOptions.watchdogMs ?? 30_000;

  let worker: Worker | null = null;
  let fallbackHandler: WorkerHandler | null = null;
  let nextRequestId = 1;
  let latestScanId = 0;
  let latestRedactId = 0;
  let watchdogTimer: ReturnType<typeof setTimeout> | null = null;

  const clearWatchdog = () => {
    if (watchdogTimer !== null) {
      clearTimeout(watchdogTimer);
      watchdogTimer = null;
    }
  };

  const resetWatchdog = (requestId: number) => {
    clearWatchdog();
    if (!useWebWorker || watchdogMs <= 0) return;

    watchdogTimer = setTimeout(() => {
      if (requestId !== latestScanId && requestId !== latestRedactId) {
        return;
      }
      if (worker) {
        worker.terminate();
        worker = null;
      }
      callbacks.onError(
        'INTERNAL',
        'Processing timed out. Worker was reset.',
        requestId
      );
    }, watchdogMs);
  };

  const handleResponse = (msg: WorkerResponse) => {
    switch (msg.type) {
      case 'PROGRESS':
        if (msg.requestId !== latestScanId) return;
        resetWatchdog(msg.requestId);
        callbacks.onProgress?.(msg.processed, msg.total, msg.requestId);
        break;

      case 'SCAN_RESULT':
        if (msg.requestId !== latestScanId) return;
        callbacks.onScanResult(
          msg.document,
          msg.scan,
          msg.isCsvFallback,
          msg.requestId
        );
        break;

      case 'REDACT_RESULT':
        if (msg.requestId !== latestRedactId) return;
        clearWatchdog();
        callbacks.onRedactResult(msg.redaction, msg.requestId);
        break;

      case 'ERROR':
        if (
          msg.requestId !== latestScanId &&
          msg.requestId !== latestRedactId
        ) {
          return;
        }
        clearWatchdog();
        callbacks.onError(msg.code, msg.message, msg.requestId);
        break;
    }
  };

  const ensureTransport = () => {
    if (useWebWorker) {
      if (!worker) {
        worker = new Worker(
          new URL('./sanitizer.worker.ts', import.meta.url),
          { type: 'module' }
        );
        worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
          handleResponse(event.data);
        };
        worker.onerror = (event: ErrorEvent) => {
          clearWatchdog();
          const activeId = Math.max(latestScanId, latestRedactId);
          callbacks.onError(
            'INTERNAL',
            event.message || 'Web Worker crashed.',
            activeId
          );
          worker?.terminate();
          worker = null;
        };
      }
      return;
    }

    if (!fallbackHandler) {
      fallbackHandler = createWorkerHandler((msg) => {
        queueMicrotask(() => handleResponse(msg));
      });
    }
  };

  const post = (req: WorkerRequest) => {
    ensureTransport();
    if (worker) {
      worker.postMessage(req);
    } else if (fallbackHandler) {
      void fallbackHandler.handleMessage(req);
    }
  };

  return {
    scan: (source, content, options, scanOptions) => {
      if (latestScanId > 0) {
        post({ type: 'CANCEL', requestId: latestScanId });
      }
      const requestId = nextRequestId++;
      latestScanId = requestId;
      latestRedactId = requestId;
      resetWatchdog(requestId);
      post({
        type: 'SCAN_REQUEST',
        requestId,
        source,
        content,
        options,
        scanOptions,
      });
      return requestId;
    },

    redact: (options) => {
      const requestId = nextRequestId++;
      latestRedactId = requestId;
      resetWatchdog(requestId);
      post({
        type: 'REDACT_REQUEST',
        requestId,
        options,
      });
      return requestId;
    },

    cancel: (requestId) => {
      clearWatchdog();
      post({ type: 'CANCEL', requestId });
    },

    clear: () => {
      clearWatchdog();
      latestScanId = nextRequestId++;
      latestRedactId = latestScanId;
      post({ type: 'CLEAR' });
    },

    terminate: () => {
      clearWatchdog();
      if (worker) {
        worker.terminate();
        worker = null;
      }
      fallbackHandler = null;
    },
  };
}
