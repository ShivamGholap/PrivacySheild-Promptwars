import Papa from 'papaparse';
import { detectEol, parseTextDocument, stripBom } from './document';
import type { DocumentModel, RedactedSegment, Segment } from './types';

export interface CsvParseOutcome {
  document: DocumentModel;
  isFallbackText: boolean;
}

/**
 * Parses CSV content using Papa Parse (preserving quoted fields, embedded
 * commas, escaped quotes, line endings, and BOM). Falls back to plain text
 * mode if Papa Parse cannot produce any rows due to fatal errors.
 */
export function parseCsvDocument(rawText: string): CsvParseOutcome {
  const { text, hadBom } = stripBom(rawText);
  const eol = detectEol(text);
  const trailingNewline = text.endsWith('\n');

  if (text.length === 0) {
    return {
      document: {
        kind: 'csv',
        segments: [],
        eol,
        trailingNewline: false,
        hadBom,
        csvMeta: {
          delimiter: ',',
          rowCount: 0,
          colCount: 0,
        },
      },
      isFallbackText: false,
    };
  }

  const parsed = Papa.parse<string[]>(text, {
    header: false,
    skipEmptyLines: false,
  });

  if (parsed.errors.length > 0 && parsed.data.length === 0) {
    return {
      document: parseTextDocument(rawText),
      isFallbackText: true,
    };
  }

  const segments: Segment[] = [];
  let segId = 0;
  let maxCols = 0;

  parsed.data.forEach((rowCells, rowIdx) => {
    const cells = Array.isArray(rowCells) ? rowCells : [String(rowCells)];
    maxCols = Math.max(maxCols, cells.length);
    cells.forEach((cell, colIdx) => {
      segments.push({
        id: segId++,
        text: cell ?? '',
        row: rowIdx,
        col: colIdx,
      });
    });
  });

  return {
    document: {
      kind: 'csv',
      segments,
      eol,
      trailingNewline,
      hadBom,
      csvMeta: {
        delimiter: parsed.meta.delimiter || ',',
        rowCount: parsed.data.length,
        colCount: maxCols,
      },
    },
    isFallbackText: false,
  };
}

/**
 * Serializes redacted CSV segments back to CSV using Papa Parse unparse,
 * optionally guarding cells starting with '=', '+', '-', or '@' against
 * spreadsheet formula injection.
 */
export function unparseCsvDocument(
  doc: DocumentModel,
  rows: RedactedSegment[],
  csvFormulaProtection: boolean
): string {
  if (rows.length === 0) {
    return doc.hadBom ? '\uFEFF' : '';
  }

  const rowMap = new Map<number, string[]>();
  for (const row of rows) {
    const cells = rowMap.get(row.row) ?? [];
    let cellText = row.text;
    if (csvFormulaProtection && /^[=+\-@]/.test(cellText)) {
      cellText = `'${cellText}`;
    }
    cells.push(cellText);
    rowMap.set(row.row, cells);
  }

  const matrix = Array.from(rowMap.values());
  const delimiter = doc.csvMeta?.delimiter ?? ',';
  const serialized = Papa.unparse(matrix, {
    delimiter,
    newline: doc.eol,
  });

  return doc.hadBom ? `\uFEFF${serialized}` : serialized;
}
