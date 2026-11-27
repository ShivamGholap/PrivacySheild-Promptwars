import type { DocumentModel, RedactedSegment, Segment } from './types';

export function stripBom(raw: string): { text: string; hadBom: boolean } {
  if (raw.startsWith('\uFEFF')) {
    return { text: raw.slice(1), hadBom: true };
  }
  return { text: raw, hadBom: false };
}

export function detectEol(text: string): '\n' | '\r\n' {
  return text.includes('\r\n') ? '\r\n' : '\n';
}

/**
 * Parses plain text into a line-segmented DocumentModel, preserving BOM,
 * dominant line ending, and trailing newline state.
 */
export function parseTextDocument(rawText: string): DocumentModel {
  const { text, hadBom } = stripBom(rawText);
  const eol = detectEol(text);
  const trailingNewline = text.endsWith('\n');

  if (text.length === 0) {
    return {
      kind: 'text',
      segments: [],
      eol,
      trailingNewline: false,
      hadBom,
    };
  }

  const lines = text.split(/\r?\n/);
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
    trailingNewline,
    hadBom,
  };
}

/**
 * Reconstructs plain text from redacted segments, preserving original EOL
 * and UTF-8 BOM if present. Never applies CSV-specific formula protection.
 */
export function reconstructTextDocument(
  doc: DocumentModel,
  rows: RedactedSegment[]
): string {
  if (rows.length === 0) {
    return doc.hadBom ? '\uFEFF' : '';
  }
  const body = rows.map((row) => row.text).join(doc.eol);
  return doc.hadBom ? `\uFEFF${body}` : body;
}
