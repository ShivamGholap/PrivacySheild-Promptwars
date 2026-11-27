import { unparseCsvDocument } from './csv';
import { reconstructTextDocument } from './document';
import { formatFullMask, formatPartialMask } from './redactors/maskers';
import { PseudonymStore } from './redactors/pseudonymStore';
import type {
  DocumentModel,
  Entity,
  EntityCountMap,
  Options,
  PartialMaskConfig,
  RedactResult,
  RedactedSegment,
  ReplacementSpan,
  ScanResult,
} from './types';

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

function resolveReplacement(
  entity: Entity,
  options: Options,
  store: PseudonymStore,
  partialConfig?: Partial<PartialMaskConfig>
): string {
  switch (options.mode) {
    case 'FULL':
      return formatFullMask(entity.type, options.labelledFullMask);
    case 'PARTIAL':
      return formatPartialMask(entity.type, entity.raw, partialConfig);
    case 'PSEUDONYM':
      return store.getOrCreate(entity.type, entity.canonicalKey);
  }
}

function reconstructOutputText(
  doc: DocumentModel,
  rows: RedactedSegment[],
  csvFormulaProtection: boolean
): string {
  if (doc.kind === 'csv') {
    return unparseCsvDocument(doc, rows, csvFormulaProtection);
  }
  return reconstructTextDocument(doc, rows);
}

/**
 * Redacts or pseudonymizes detected entities across all segments of a
 * DocumentModel in a single deterministic left-to-right pass.
 *
 * - Respects `options.enabledTypes` (disabled categories remain verbatim).
 * - Defensively skips malformed or overlapping entity spans to prevent offset corruption.
 * - Keeps reversible pseudonym mappings strictly in volatile memory for the call/session.
 */
export function redactDocument(
  doc: DocumentModel,
  scan: ScanResult,
  options: Options,
  partialConfig?: Partial<PartialMaskConfig>
): RedactResult {
  const startTime = performance.now();
  const replaced = createEmptyCountMap();
  const kept = createEmptyCountMap();
  const store = new PseudonymStore();

  const entitiesBySegment = new Map<number, Entity[]>();
  for (const entity of scan.entities) {
    const list = entitiesBySegment.get(entity.segmentId) ?? [];
    list.push(entity);
    entitiesBySegment.set(entity.segmentId, list);
  }

  const rows: RedactedSegment[] = doc.segments.map((segment) => {
    const rawEntities = entitiesBySegment.get(segment.id);
    if (!rawEntities || rawEntities.length === 0) {
      return {
        segmentId: segment.id,
        row: segment.row,
        col: segment.col,
        text: segment.text,
        spans: [],
        changed: false,
      };
    }

    // Defensive sort: earliest start first, longer span first on tie
    const segEntities = [...rawEntities].sort((a, b) => {
      if (a.start !== b.start) return a.start - b.start;
      return b.end - b.start - (a.end - a.start);
    });

    let cursor = 0;
    let outText = '';
    const spans: ReplacementSpan[] = [];
    let changed = false;

    for (const ent of segEntities) {
      // Defensive bounds and overlap guard
      if (
        ent.start < 0 ||
        ent.end > segment.text.length ||
        ent.end <= ent.start ||
        ent.start < cursor
      ) {
        continue;
      }

      outText += segment.text.slice(cursor, ent.start);

      if (!options.enabledTypes[ent.type]) {
        outText += segment.text.slice(ent.start, ent.end);
        kept[ent.type] += 1;
        kept.total += 1;
        cursor = ent.end;
        continue;
      }

      changed = true;
      replaced[ent.type] += 1;
      replaced.total += 1;

      const replacement = resolveReplacement(ent, options, store, partialConfig);
      const spanStart = outText.length;
      outText += replacement;

      spans.push({
        start: spanStart,
        end: outText.length,
        entityId: ent.id,
        type: ent.type,
      });

      cursor = ent.end;
    }

    outText += segment.text.slice(cursor);

    return {
      segmentId: segment.id,
      row: segment.row,
      col: segment.col,
      text: outText,
      spans,
      changed,
    };
  });

  const outputText = reconstructOutputText(
    doc,
    rows,
    options.csvFormulaProtection
  );

  const durationMs = Number(
    Math.max(0, performance.now() - startTime).toFixed(2)
  );

  return {
    rows,
    outputText,
    mapping: options.mode === 'PSEUDONYM' ? store.entries() : [],
    stats: { replaced, kept },
    durationMs,
  };
}
