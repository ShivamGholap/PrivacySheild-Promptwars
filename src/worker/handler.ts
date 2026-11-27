import { parseCsvDocument } from '@/engine/csv';
import { parseTextDocument } from '@/engine/document';
import { redactDocument } from '@/engine/redact';
import { scanSegments } from '@/engine/scan';
import type {
  DocumentModel,
  Entity,
  EntityCountMap,
  ScanResult,
} from '@/engine/types';
import type { WorkerRequest, WorkerResponse } from './protocol';

function createEmptyCountMap(): EntityCountMap {
  return {
    EMAIL: 0,
    PHONE: 0,
    IP_ADDRESS: 0,
    PAN: 0,
    AADHAAR: 0,
    CREDIT_CARD: 0,
    total: 0,
  };
}

function addCounts(target: EntityCountMap, source: EntityCountMap): void {
  target.EMAIL += source.EMAIL;
  target.PHONE += source.PHONE;
  target.IP_ADDRESS += source.IP_ADDRESS;
  target.PAN += source.PAN;
  target.AADHAAR += source.AADHAAR;
  target.CREDIT_CARD += source.CREDIT_CARD;
  target.total += source.total;
}

export interface WorkerHandler {
  handleMessage: (msg: WorkerRequest) => Promise<void>;
  hasDocument: () => boolean;
}

/**
 * Pure, framework-agnostic message handler for the PrivacyShield worker.
 * Holds the active DocumentModel and ScanResult strictly in volatile memory.
 */
export function createWorkerHandler(
  post: (msg: WorkerResponse) => void,
  chunkSize = 2000
): WorkerHandler {
  let currentDoc: DocumentModel | null = null;
  let currentScan: ScanResult | null = null;
  let activeScanId: number | null = null;
  const cancelledIds = new Set<number>();

  const yieldToEventLoop = (): Promise<void> =>
    new Promise((resolve) => {
      setTimeout(resolve, 0);
    });

  const handleScan = async (
    msg: Extract<WorkerRequest, { type: 'SCAN_REQUEST' }>
  ): Promise<void> => {
    const { requestId, source, content, options, scanOptions } = msg;

    if (activeScanId !== null && activeScanId !== requestId) {
      cancelledIds.add(activeScanId);
    }
    activeScanId = requestId;

    try {
      const startTime = performance.now();
      let doc: DocumentModel;
      let isCsvFallback = false;

      if (source === 'csv') {
        const parsed = parseCsvDocument(content);
        doc = parsed.document;
        isCsvFallback = parsed.isFallbackText;
      } else {
        doc = parseTextDocument(content);
      }

      if (cancelledIds.has(requestId)) {
        return;
      }

      const totalSegments = doc.segments.length;
      const entities: Entity[] = [];
      const counts = createEmptyCountMap();
      const rejected = createEmptyCountMap();
      let entitySeq = 1;
      let lastProgressAt = performance.now();

      for (let offset = 0; offset < totalSegments; offset += chunkSize) {
        if (cancelledIds.has(requestId)) {
          return;
        }

        const slice = doc.segments.slice(offset, offset + chunkSize);
        const chunkResult = scanSegments(slice, scanOptions);

        for (const ent of chunkResult.entities) {
          entities.push({
            ...ent,
            id: `ent-${entitySeq++}`,
          });
        }
        addCounts(counts, chunkResult.counts);
        addCounts(rejected, chunkResult.rejected);

        const processed = Math.min(offset + slice.length, totalSegments);
        const now = performance.now();
        if (processed < totalSegments && now - lastProgressAt >= 100) {
          post({
            type: 'PROGRESS',
            requestId,
            processed,
            total: totalSegments,
          });
          lastProgressAt = now;
        }

        if (processed < totalSegments) {
          await yieldToEventLoop();
        }
      }

      if (cancelledIds.has(requestId)) {
        return;
      }

      const durationMs = Number(
        Math.max(0, performance.now() - startTime).toFixed(2)
      );
      const scan: ScanResult = {
        entities,
        counts,
        rejected,
        durationMs,
        segmentCount: totalSegments,
        isMocked: false,
      };

      currentDoc = doc;
      currentScan = scan;

      post({
        type: 'SCAN_RESULT',
        requestId,
        document: doc,
        scan,
        isCsvFallback,
      });

      if (cancelledIds.has(requestId)) {
        return;
      }

      const redaction = redactDocument(doc, scan, options);
      post({
        type: 'REDACT_RESULT',
        requestId,
        redaction,
      });
    } catch (err) {
      if (cancelledIds.has(requestId)) {
        return;
      }
      const message =
        err instanceof Error ? err.message : 'Unexpected worker error';
      post({
        type: 'ERROR',
        requestId,
        code: 'INTERNAL',
        message,
      });
    } finally {
      cancelledIds.delete(requestId);
      if (activeScanId === requestId) {
        activeScanId = null;
      }
    }
  };

  const handleRedact = (
    msg: Extract<WorkerRequest, { type: 'REDACT_REQUEST' }>
  ): void => {
    if (!currentDoc || !currentScan) {
      post({
        type: 'ERROR',
        requestId: msg.requestId,
        code: 'NO_DOCUMENT',
        message: 'No scanned document in worker memory.',
      });
      return;
    }

    try {
      const redaction = redactDocument(currentDoc, currentScan, msg.options);
      post({
        type: 'REDACT_RESULT',
        requestId: msg.requestId,
        redaction,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to redact document';
      post({
        type: 'ERROR',
        requestId: msg.requestId,
        code: 'INTERNAL',
        message,
      });
    }
  };

  return {
    hasDocument: () => currentDoc !== null && currentScan !== null,
    handleMessage: async (msg: WorkerRequest): Promise<void> => {
      switch (msg.type) {
        case 'SCAN_REQUEST':
          await handleScan(msg);
          break;
        case 'REDACT_REQUEST':
          handleRedact(msg);
          break;
        case 'CANCEL':
          cancelledIds.add(msg.requestId);
          break;
        case 'CLEAR':
          if (activeScanId !== null) {
            cancelledIds.add(activeScanId);
            activeScanId = null;
          }
          currentDoc = null;
          currentScan = null;
          break;
      }
    },
  };
}
