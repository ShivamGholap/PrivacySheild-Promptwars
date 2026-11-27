import { describe, expect, it } from 'vitest';
import { DEFAULT_OPTIONS } from '@/lib/config';
import { parseCsvDocument, unparseCsvDocument } from '@/engine/csv';
import { parseTextDocument, reconstructTextDocument } from '@/engine/document';
import { redactDocument } from '@/engine/redact';
import { scanSegments } from '@/engine/scan';

describe('P4 TXT & CSV Document Processing', () => {
  it('parses quoted CSV fields, embedded commas, escaped quotes, CRLF, and UTF-8 BOM', () => {
    const rawCsv =
      '\uFEFF"name","notes","email"\r\n"Alice, A.","Said ""hello""","alice@example.com"';

    const { document: doc, isFallbackText } = parseCsvDocument(rawCsv);
    expect(isFallbackText).toBe(false);
    expect(doc.kind).toBe('csv');
    expect(doc.hadBom).toBe(true);
    expect(doc.eol).toBe('\r\n');
    expect(doc.csvMeta?.rowCount).toBe(2);
    expect(doc.csvMeta?.colCount).toBe(3);

    const scan = scanSegments(doc.segments);
    const redacted = redactDocument(doc, scan, {
      ...DEFAULT_OPTIONS,
      mode: 'FULL',
      labelledFullMask: true,
    });

    expect(redacted.outputText).toBe(
      '\uFEFFname,notes,email\r\n"Alice, A.","Said ""hello""",[REDACTED:EMAIL]'
    );
  });

  it('applies CSV formula injection protection only to CSV cells when enabled', () => {
    const csvInput = 'user,formula,email\nAlice,=SUM(A1:A2),alice@example.com';
    const { document: csvDoc } = parseCsvDocument(csvInput);
    const csvScan = scanSegments(csvDoc.segments);

    const protectedCsv = redactDocument(csvDoc, csvScan, {
      ...DEFAULT_OPTIONS,
      mode: 'FULL',
      csvFormulaProtection: true,
    });
    expect(protectedCsv.outputText).toBe(
      "user,formula,email\nAlice,'=SUM(A1:A2),[REDACTED]"
    );

    const unprotectedCsv = redactDocument(csvDoc, csvScan, {
      ...DEFAULT_OPTIONS,
      mode: 'FULL',
      csvFormulaProtection: false,
    });
    expect(unprotectedCsv.outputText).toBe(
      'user,formula,email\nAlice,=SUM(A1:A2),[REDACTED]'
    );

    // Ordinary TXT files must NEVER receive CSV formula-injection prefixing
    const txtInput = '=cmd|calc\nContact alice@example.com';
    const txtDoc = parseTextDocument(txtInput);
    const txtScan = scanSegments(txtDoc.segments);
    const redactedTxt = redactDocument(txtDoc, txtScan, {
      ...DEFAULT_OPTIONS,
      mode: 'FULL',
      csvFormulaProtection: true,
    });
    expect(redactedTxt.outputText).toBe('=cmd|calc\nContact [REDACTED]');
  });

  it('handles empty TXT and CSV inputs and preserves BOM on empty reconstruction', () => {
    const emptyTxt = parseTextDocument('\uFEFF');
    expect(emptyTxt.segments).toHaveLength(0);
    expect(reconstructTextDocument(emptyTxt, [])).toBe('\uFEFF');

    const { document: emptyCsv } = parseCsvDocument('');
    expect(emptyCsv.segments).toHaveLength(0);
    expect(unparseCsvDocument(emptyCsv, [], true)).toBe('');
  });
});
