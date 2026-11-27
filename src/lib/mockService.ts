import type {
  DocumentKind,
  DocumentModel,
  Entity,
  EntityCountMap,
  EntityType,
  Options,
  PseudonymMappingEntry,
  RedactResult,
  RedactedSegment,
  ReplacementSpan,
  ScanResult,
  Segment,
} from '@/state/types';
import { ENTITY_META } from '@/lib/config';

/**
 * MOCK SERVICE FOR PHASE P1 UI IMPLEMENTATION ONLY.
 * -------------------------------------------------
 * This module does NOT implement real PII detection, Luhn/Verhoeff checksums,
 * or Web Worker processing. It provides deterministic mock scan/redact outputs
 * for synthetic sample fixtures so all UI workflows can be verified in P1.
 * Replaced by the real engine & Web Worker in Phase P2–P3.
 */

const SYNTHETIC_FIXTURES: Array<{
  pattern: string;
  type: EntityType;
  canonicalKey: string;
  confidence: 'HIGH' | 'MEDIUM';
  validator: 'luhn' | 'verhoeff' | 'structure';
  partial: string;
}> = [
  {
    pattern: 'Alice@Example.com',
    type: 'EMAIL',
    canonicalKey: 'alice@example.com',
    confidence: 'MEDIUM',
    validator: 'structure',
    partial: 'A***@Example.com',
  },
  {
    pattern: 'alice@example.com',
    type: 'EMAIL',
    canonicalKey: 'alice@example.com',
    confidence: 'MEDIUM',
    validator: 'structure',
    partial: 'a***@example.com',
  },
  {
    pattern: 'rohan.verma@example.com',
    type: 'EMAIL',
    canonicalKey: 'rohan.verma@example.com',
    confidence: 'MEDIUM',
    validator: 'structure',
    partial: 'r***@example.com',
  },
  {
    pattern: '+91 98765 43210',
    type: 'PHONE',
    canonicalKey: '9876543210',
    confidence: 'MEDIUM',
    validator: 'structure',
    partial: '+XX XXXXX X3210',
  },
  {
    pattern: '9876543210',
    type: 'PHONE',
    canonicalKey: '9876543210',
    confidence: 'MEDIUM',
    validator: 'structure',
    partial: 'XXXXXX3210',
  },
  {
    pattern: '(415) 555-0132',
    type: 'PHONE',
    canonicalKey: '4155550132',
    confidence: 'MEDIUM',
    validator: 'structure',
    partial: '(XXX) XXX-0132',
  },
  {
    pattern: '192.168.1.10',
    type: 'IP_ADDRESS',
    canonicalKey: '192.168.1.10',
    confidence: 'MEDIUM',
    validator: 'structure',
    partial: '192.168.X.X',
  },
  {
    pattern: '10.0.0.255',
    type: 'IP_ADDRESS',
    canonicalKey: '10.0.0.255',
    confidence: 'MEDIUM',
    validator: 'structure',
    partial: '10.0.X.X',
  },
  {
    pattern: '2001:db8::1',
    type: 'IP_ADDRESS',
    canonicalKey: '2001:db8::1',
    confidence: 'MEDIUM',
    validator: 'structure',
    partial: '2001:XXXX::X',
  },
  {
    pattern: 'ABCPE1234F',
    type: 'PAN',
    canonicalKey: 'ABCPE1234F',
    confidence: 'MEDIUM',
    validator: 'structure',
    partial: 'XXXXXX234F',
  },
  {
    pattern: 'BFDPM9876K',
    type: 'PAN',
    canonicalKey: 'BFDPM9876K',
    confidence: 'MEDIUM',
    validator: 'structure',
    partial: 'XXXXXX876K',
  },
  {
    pattern: '2345 6789 0124',
    type: 'AADHAAR',
    canonicalKey: '234567890124',
    confidence: 'HIGH',
    validator: 'verhoeff',
    partial: 'XXXX XXXX 0124',
  },
  {
    pattern: '4987 6543 2102',
    type: 'AADHAAR',
    canonicalKey: '498765432102',
    confidence: 'HIGH',
    validator: 'verhoeff',
    partial: 'XXXX XXXX 2102',
  },
  {
    pattern: '4111 1111 1111 1111',
    type: 'CREDIT_CARD',
    canonicalKey: '4111111111111111',
    confidence: 'HIGH',
    validator: 'luhn',
    partial: 'XXXX XXXX XXXX 1111',
  },
  {
    pattern: '5555 5555 5555 4444',
    type: 'CREDIT_CARD',
    canonicalKey: '5555555555554444',
    confidence: 'HIGH',
    validator: 'luhn',
    partial: 'XXXX XXXX XXXX 4444',
  },
];

const MOCK_DECOYS: Array<{ pattern: string; type: EntityType }> = [
  { pattern: 'icon@2x.png', type: 'EMAIL' },
  { pattern: '4111 1111 1111 1112', type: 'CREDIT_CARD' },
  { pattern: '2345 6789 0125', type: 'AADHAAR' },
  { pattern: '999.1.1.1', type: 'IP_ADDRESS' },
];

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

export function buildMockDocument(text: string, kind: DocumentKind): DocumentModel {
  const eol: '\n' | '\r\n' = text.includes('\r\n') ? '\r\n' : '\n';
  const lines = text.split(/\r?\n/);

  if (kind === 'csv') {
    const segments: Segment[] = [];
    let segId = 0;
    let maxCols = 0;
    lines.forEach((line, rowIdx) => {
      const cells = line.split(',');
      maxCols = Math.max(maxCols, cells.length);
      cells.forEach((cell, colIdx) => {
        segments.push({
          id: segId++,
          text: cell,
          row: rowIdx,
          col: colIdx,
        });
      });
    });

    return {
      kind: 'csv',
      segments,
      eol,
      trailingNewline: text.endsWith('\n'),
      hadBom: false,
      csvMeta: {
        delimiter: ',',
        rowCount: lines.length,
        colCount: maxCols,
      },
    };
  }

  const segments: Segment[] = lines.map((line, idx) => ({
    id: idx,
    text: line,
    row: idx,
    col: null,
  }));

  return {
    kind: 'text',
    segments,
    eol,
    trailingNewline: text.endsWith('\n'),
    hadBom: false,
  };
}

export function mockScanDocument(doc: DocumentModel): ScanResult {
  const entities: Entity[] = [];
  const counts = createEmptyCountMap();
  const rejected = createEmptyCountMap();
  let entityCounter = 1;

  for (const segment of doc.segments) {
    const matchedInSegment: Entity[] = [];

    for (const fixture of SYNTHETIC_FIXTURES) {
      let searchFrom = 0;
      while (searchFrom < segment.text.length) {
        const idx = segment.text.indexOf(fixture.pattern, searchFrom);
        if (idx === -1) break;

        const end = idx + fixture.pattern.length;
        const overlaps = matchedInSegment.some(
          (e) => idx < e.end && end > e.start
        );

        if (!overlaps) {
          matchedInSegment.push({
            id: `mock-ent-${entityCounter++}`,
            type: fixture.type,
            segmentId: segment.id,
            start: idx,
            end,
            raw: fixture.pattern,
            canonicalKey: fixture.canonicalKey,
            confidence: fixture.confidence,
            validator: fixture.validator,
          });
        }
        searchFrom = end;
      }
    }

    matchedInSegment.sort((a, b) => a.start - b.start);
    for (const ent of matchedInSegment) {
      entities.push(ent);
      counts[ent.type] += 1;
      counts.total += 1;
    }

    for (const decoy of MOCK_DECOYS) {
      if (segment.text.includes(decoy.pattern)) {
        rejected[decoy.type] += 1;
        rejected.total += 1;
      }
    }
  }

  return {
    entities,
    counts,
    rejected,
    durationMs: doc.segments.length > 0 ? 12 : 0,
    segmentCount: doc.segments.length,
    isMocked: true,
  };
}

function maskCanonicalPreview(type: EntityType, canonicalKey: string): string {
  if (type === 'EMAIL') {
    const parts = canonicalKey.split('@');
    const local = parts[0] ?? '';
    const domain = parts[1] ?? '';
    return `${local.slice(0, 1)}•••••@${domain}`;
  }
  if (canonicalKey.length <= 4) return '••••';
  return `${'•'.repeat(Math.min(8, canonicalKey.length - 4))}${canonicalKey.slice(-4)}`;
}

export function mockRedactDocument(
  doc: DocumentModel,
  scan: ScanResult,
  options: Options
): RedactResult {
  const replaced = createEmptyCountMap();
  const kept = createEmptyCountMap();
  const counters: Record<EntityType, number> = {
    EMAIL: 0,
    PHONE: 0,
    IP_ADDRESS: 0,
    PAN: 0,
    AADHAAR: 0,
    CREDIT_CARD: 0,
  };
  const mappingLookup = new Map<string, PseudonymMappingEntry>();
  const entitiesBySegment = new Map<number, Entity[]>();

  for (const ent of scan.entities) {
    const list = entitiesBySegment.get(ent.segmentId) ?? [];
    list.push(ent);
    entitiesBySegment.set(ent.segmentId, list);
  }

  const rows: RedactedSegment[] = doc.segments.map((segment) => {
    const segEntities = entitiesBySegment.get(segment.id) ?? [];
    if (segEntities.length === 0) {
      return {
        segmentId: segment.id,
        row: segment.row,
        col: segment.col,
        text: segment.text,
        spans: [],
        changed: false,
      };
    }

    let cursor = 0;
    let outText = '';
    const spans: ReplacementSpan[] = [];
    let changed = false;

    for (const ent of segEntities) {
      outText += segment.text.slice(cursor, ent.start);

      if (!options.enabledTypes[ent.type]) {
        outText += ent.raw;
        kept[ent.type] += 1;
        kept.total += 1;
        cursor = ent.end;
        continue;
      }

      changed = true;
      replaced[ent.type] += 1;
      replaced.total += 1;

      let replacement = '[REDACTED]';
      if (options.mode === 'FULL') {
        replacement = options.labelledFullMask
          ? `[REDACTED:${ent.type === 'CREDIT_CARD' ? 'CARD' : ent.type === 'IP_ADDRESS' ? 'IP' : ent.type}]`
          : '[REDACTED]';
      } else if (options.mode === 'PARTIAL') {
        const fixture = SYNTHETIC_FIXTURES.find((f) => f.pattern === ent.raw);
        replacement = fixture ? fixture.partial : 'XXXX-XXXX';
      } else if (options.mode === 'PSEUDONYM') {
        const key = `${ent.type}:${ent.canonicalKey}`;
        let entry = mappingLookup.get(key);
        if (!entry) {
          counters[ent.type] += 1;
          const num = String(counters[ent.type]).padStart(2, '0');
          const prefix = ENTITY_META[ent.type].pseudonymPrefix;
          entry = {
            placeholder: `${prefix}_${num}`,
            type: ent.type,
            canonicalKey: ent.canonicalKey,
            maskedPreview: maskCanonicalPreview(ent.type, ent.canonicalKey),
            occurrences: 0,
          };
          mappingLookup.set(key, entry);
        }
        entry.occurrences += 1;
        replacement = entry.placeholder;
      }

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

  let outputText = '';
  if (doc.kind === 'csv') {
    const rowMap = new Map<number, string[]>();
    for (const r of rows) {
      const cells = rowMap.get(r.row) ?? [];
      let cellText = r.text;
      if (
        options.csvFormulaProtection &&
        /^[=+\-@]/.test(cellText)
      ) {
        cellText = `'${cellText}`;
      }
      cells.push(cellText);
      rowMap.set(r.row, cells);
    }
    outputText = Array.from(rowMap.values())
      .map((cells) => cells.join(doc.csvMeta?.delimiter ?? ','))
      .join(doc.eol);
  } else {
    outputText = rows.map((r) => r.text).join(doc.eol);
  }

  return {
    rows,
    outputText,
    mapping: options.mode === 'PSEUDONYM' ? Array.from(mappingLookup.values()) : [],
    stats: { replaced, kept },
    durationMs: doc.segments.length > 0 ? 4 : 0,
  };
}
