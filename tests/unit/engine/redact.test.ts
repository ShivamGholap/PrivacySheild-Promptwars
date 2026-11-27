import { describe, expect, it } from 'vitest';
import { DEFAULT_OPTIONS } from '@/lib/config';
import { scanSegments } from '@/engine/scan';
import { redactDocument } from '@/engine/redact';
import { formatFullMask, formatPartialMask } from '@/engine/redactors/maskers';
import { PseudonymStore } from '@/engine/redactors/pseudonymStore';
import type { DocumentModel, Entity, Options, ScanResult } from '@/engine/types';

function makeTextDoc(text: string): DocumentModel {
  const eol: '\n' | '\r\n' = text.includes('\r\n') ? '\r\n' : '\n';
  const lines = text.split(/\r?\n/);
  return {
    kind: 'text',
    segments: lines.map((line, idx) => ({
      id: idx,
      text: line,
      row: idx,
      col: null,
    })),
    eol,
    trailingNewline: text.endsWith('\n'),
    hadBom: false,
  };
}

function makeCsvDoc(lines: string[][]): DocumentModel {
  const segments = [];
  let id = 0;
  for (let r = 0; r < lines.length; r += 1) {
    const row = lines[r] ?? [];
    for (let c = 0; c < row.length; c += 1) {
      segments.push({
        id: id++,
        text: row[c] ?? '',
        row: r,
        col: c,
      });
    }
  }
  return {
    kind: 'csv',
    segments,
    eol: '\n',
    trailingNewline: false,
    hadBom: false,
    csvMeta: {
      delimiter: ',',
      rowCount: lines.length,
      colCount: lines[0]?.length ?? 0,
    },
  };
}

function scanAndRedact(
  doc: DocumentModel,
  optionOverrides?: Partial<Options>
) {
  const options: Options = {
    ...DEFAULT_OPTIONS,
    ...optionOverrides,
    enabledTypes: {
      ...DEFAULT_OPTIONS.enabledTypes,
      ...optionOverrides?.enabledTypes,
    },
  };
  const scan = scanSegments(doc.segments, {
    requireIssuerPrefix: options.requireIssuerPrefix,
    strictPhone: options.strictPhone,
  });
  return { scan, result: redactDocument(doc, scan, options) };
}

describe('P3 Redaction & Pseudonymization Engine', () => {
  describe('1. Full masking mode', () => {
    it('replaces all detected entities with [REDACTED] when unlabelled', () => {
      const doc = makeTextDoc(
        'Contact alice@example.com or +91 98765 43210 from 192.168.1.10.'
      );
      const { result } = scanAndRedact(doc, {
        mode: 'FULL',
        labelledFullMask: false,
      });

      expect(result.outputText).toBe(
        'Contact [REDACTED] or [REDACTED] from [REDACTED].'
      );
      expect(result.stats.replaced.total).toBe(3);
      expect(result.stats.kept.total).toBe(0);
      expect(result.mapping).toEqual([]);
    });

    it('supports labelled [REDACTED:TYPE] masks for every entity category', () => {
      expect(formatFullMask('EMAIL', true)).toBe('[REDACTED:EMAIL]');
      expect(formatFullMask('PHONE', true)).toBe('[REDACTED:PHONE]');
      expect(formatFullMask('IP_ADDRESS', true)).toBe('[REDACTED:IP]');
      expect(formatFullMask('PAN', true)).toBe('[REDACTED:PAN]');
      expect(formatFullMask('AADHAAR', true)).toBe('[REDACTED:AADHAAR]');
      expect(formatFullMask('CREDIT_CARD', true)).toBe('[REDACTED:CARD]');

      const doc = makeTextDoc(
        'PAN ABCPE1234F, Aadhaar 2345 6789 0124, Card 4111 1111 1111 1111'
      );
      const { result } = scanAndRedact(doc, {
        mode: 'FULL',
        labelledFullMask: true,
      });

      expect(result.outputText).toBe(
        'PAN [REDACTED:PAN], Aadhaar [REDACTED:AADHAAR], Card [REDACTED:CARD]'
      );
    });
  });

  describe('2. Partial masking mode', () => {
    it('applies category-specific partial masking rules while preserving context', () => {
      expect(formatPartialMask('EMAIL', 'alice@example.com')).toBe(
        'a***@example.com'
      );
      expect(formatPartialMask('PHONE', '+91 98765 43210')).toBe(
        '+XX XXXXX X3210'
      );
      expect(formatPartialMask('PHONE', '(415) 555-0132')).toBe(
        '(XXX) XXX-0132'
      );
      expect(formatPartialMask('IP_ADDRESS', '192.168.1.10')).toBe(
        '192.168.X.X'
      );
      expect(formatPartialMask('IP_ADDRESS', '2001:db8::1')).toBe(
        '2001:XXXX::X'
      );
      expect(formatPartialMask('PAN', 'ABCPE1234F')).toBe('XXXXXX234F');
      expect(formatPartialMask('AADHAAR', '2345 6789 0124')).toBe(
        'XXXX XXXX 0124'
      );
      expect(formatPartialMask('CREDIT_CARD', '4111 1111 1111 1111')).toBe(
        'XXXX XXXX XXXX 1111'
      );
    });

    it('supports configurable visible character counts', () => {
      expect(
        formatPartialMask('EMAIL', 'rohan.verma@example.com', {
          emailVisibleLocalChars: 3,
        })
      ).toBe('roh***@example.com');
      expect(
        formatPartialMask('CREDIT_CARD', '4111 1111 1111 1111', {
          cardVisibleDigits: 2,
        })
      ).toBe('XXXX XXXX XXXX XX11');
      expect(
        formatPartialMask('IP_ADDRESS', '10.20.30.40', {
          ipv4VisibleOctets: 1,
        })
      ).toBe('10.X.X.X');
    });
  });

  describe('3. Consistent pseudonymization mode', () => {
    it('generates namespaced IDs and reuses the same pseudonym for repeated entities', () => {
      const doc = makeTextDoc(
        [
          'User Alice@Example.com logged in from 192.168.1.10.',
          'Reply sent to alice@example.com and rohan.verma@example.com.',
          'Phone: +91 98765 43210, PAN: ABCPE1234F, Aadhaar: 2345 6789 0124, Card: 4111 1111 1111 1111.',
          'Second login from 192.168.1.10.',
        ].join('\n')
      );

      const { result } = scanAndRedact(doc, { mode: 'PSEUDONYM' });

      expect(result.outputText).toBe(
        [
          'User EMAIL_01 logged in from IP_01.',
          'Reply sent to EMAIL_01 and EMAIL_02.',
          'Phone: PHONE_01, PAN: PAN_01, Aadhaar: AADHAAR_01, Card: CARD_01.',
          'Second login from IP_01.',
        ].join('\n')
      );

      const email01 = result.mapping.find((m) => m.placeholder === 'EMAIL_01');
      expect(email01?.occurrences).toBe(2);
      expect(email01?.canonicalKey).toBe('alice@example.com');
      expect(email01?.maskedPreview).toBe('a•••••@example.com');

      const email02 = result.mapping.find((m) => m.placeholder === 'EMAIL_02');
      expect(email02?.occurrences).toBe(1);
      expect(email02?.canonicalKey).toBe('rohan.verma@example.com');

      const ip01 = result.mapping.find((m) => m.placeholder === 'IP_01');
      expect(ip01?.occurrences).toBe(2);
    });
  });

  describe('4. Entity filtering', () => {
    it('leaves disabled entity categories unchanged and excludes them from pseudonym mapping', () => {
      const doc = makeTextDoc(
        'Email alice@example.com, IP 192.168.1.10, PAN ABCPE1234F'
      );

      const { result } = scanAndRedact(doc, {
        mode: 'PSEUDONYM',
        enabledTypes: {
          EMAIL: true,
          PHONE: true,
          IP_ADDRESS: false,
          PAN: false,
          AADHAAR: true,
          CREDIT_CARD: true,
        },
      });

      expect(result.outputText).toBe(
        'Email EMAIL_01, IP 192.168.1.10, PAN ABCPE1234F'
      );
      expect(result.stats.replaced.EMAIL).toBe(1);
      expect(result.stats.replaced.total).toBe(1);
      expect(result.stats.kept.IP_ADDRESS).toBe(1);
      expect(result.stats.kept.PAN).toBe(1);
      expect(result.stats.kept.total).toBe(2);
      expect(result.mapping).toHaveLength(1);
      expect(result.mapping[0]?.placeholder).toBe('EMAIL_01');
    });
  });

  describe('5. Safe text reconstruction, offsets & overlaps', () => {
    it('produces accurate output-space ReplacementSpans with no offset corruption', () => {
      const doc = makeTextDoc(
        'Start [alice@example.com][192.168.1.10] end'
      );
      const { result } = scanAndRedact(doc, {
        mode: 'FULL',
        labelledFullMask: true,
      });

      expect(result.outputText).toBe(
        'Start [[REDACTED:EMAIL]][[REDACTED:IP]] end'
      );

      const row = result.rows[0];
      expect(row?.spans).toHaveLength(2);
      const span0 = row?.spans[0];
      const span1 = row?.spans[1];
      expect(span0).toBeDefined();
      expect(span1).toBeDefined();
      if (span0 && span1 && row) {
        expect(row.text.slice(span0.start, span0.end)).toBe('[REDACTED:EMAIL]');
        expect(row.text.slice(span1.start, span1.end)).toBe('[REDACTED:IP]');
      }
    });

    it('defensively guards against overlapping entities passed directly to redactDocument', () => {
      const doc = makeTextDoc('Card 4111 1111 1111 1111 ok');
      const overlappingEntities: Entity[] = [
        {
          id: 'e1',
          type: 'CREDIT_CARD',
          segmentId: 0,
          start: 5,
          end: 24,
          raw: '4111 1111 1111 1111',
          canonicalKey: '4111111111111111',
          confidence: 'HIGH',
          validator: 'luhn',
        },
        {
          id: 'e2',
          type: 'PHONE',
          segmentId: 0,
          start: 10,
          end: 20,
          raw: '1111 1111 ',
          canonicalKey: '11111111',
          confidence: 'LOW',
          validator: 'heuristic',
        },
      ];

      const manualScan: ScanResult = {
        entities: overlappingEntities,
        counts: {
          EMAIL: 0,
          PHONE: 1,
          IP_ADDRESS: 0,
          PAN: 0,
          AADHAAR: 0,
          CREDIT_CARD: 1,
          total: 2,
        },
        rejected: {
          EMAIL: 0,
          PHONE: 0,
          IP_ADDRESS: 0,
          PAN: 0,
          AADHAAR: 0,
          CREDIT_CARD: 0,
          total: 0,
        },
        durationMs: 1,
        segmentCount: 1,
        isMocked: false,
      };

      const res = redactDocument(doc, manualScan, {
        ...DEFAULT_OPTIONS,
        mode: 'FULL',
        labelledFullMask: true,
      });

      expect(res.outputText).toBe('Card [REDACTED:CARD] ok');
      expect(res.rows[0]?.spans).toHaveLength(1);
    });

    it('applies CSV formula injection protection on exported CSV text when enabled', () => {
      const doc = makeCsvDoc([
        ['name', 'formula', 'email'],
        ['Alice', '=CMD()', 'alice@example.com'],
      ]);
      const { result } = scanAndRedact(doc, {
        mode: 'FULL',
        csvFormulaProtection: true,
      });

      expect(result.outputText).toBe(
        "name,formula,email\nAlice,'=CMD(),[REDACTED]"
      );
    });
  });

  describe('6. Empty & malformed input handling', () => {
    it('handles empty document cleanly', () => {
      const doc: DocumentModel = {
        kind: 'text',
        segments: [],
        eol: '\n',
        trailingNewline: false,
        hadBom: false,
      };
      const { result } = scanAndRedact(doc, { mode: 'PSEUDONYM' });

      expect(result.outputText).toBe('');
      expect(result.rows).toEqual([]);
      expect(result.mapping).toEqual([]);
      expect(result.stats.replaced.total).toBe(0);
    });

    it('preserves malformed or non-PII text verbatim', () => {
      const text = 'Not PII: @@@ 123-45 999.999.999.999 <script>alert(1)</script>';
      const doc = makeTextDoc(text);
      const { result } = scanAndRedact(doc, { mode: 'PARTIAL' });

      expect(result.outputText).toBe(text);
      expect(result.rows[0]?.changed).toBe(false);
    });
  });

  describe('7. Mapping lifecycle', () => {
    it('clears all volatile mappings and resets counters on PseudonymStore.clear()', () => {
      const store = new PseudonymStore();
      expect(store.getOrCreate('EMAIL', 'alice@example.com')).toBe('EMAIL_01');
      expect(store.getOrCreate('EMAIL', 'bob@example.com')).toBe('EMAIL_02');
      expect(store.size()).toBe(2);

      store.clear();
      expect(store.size()).toBe(0);
      expect(store.entries()).toEqual([]);

      // Counters start cleanly from 01 after reset
      expect(store.getOrCreate('EMAIL', 'carol@example.com')).toBe('EMAIL_01');
    });
  });
});
