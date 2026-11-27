import { describe, expect, it } from 'vitest';
import { DEFAULT_OPTIONS } from '@/lib/config';
import { DEFAULT_SCAN_OPTIONS } from '@/engine/config';
import { createWorkerHandler } from '@/worker/handler';
import type { WorkerResponse } from '@/worker/protocol';

describe('P4 Worker Handler Protocol', () => {
  it('emits PROGRESS, SCAN_RESULT, and REDACT_RESULT for multi-chunk scans', async () => {
    const messages: WorkerResponse[] = [];
    const handler = createWorkerHandler((msg) => messages.push(msg), 2);

    const content = [
      'Line 1: alice@example.com',
      'Line 2: +91 98765 43210',
      'Line 3: 192.168.1.10',
      'Line 4: ABCPE1234F',
      'Line 5: 4111 1111 1111 1111',
    ].join('\n');

    await handler.handleMessage({
      type: 'SCAN_REQUEST',
      requestId: 1,
      source: 'text',
      content,
      options: { ...DEFAULT_OPTIONS, mode: 'PSEUDONYM' },
      scanOptions: DEFAULT_SCAN_OPTIONS,
    });

    const scanMsg = messages.find((m) => m.type === 'SCAN_RESULT');
    const redactMsg = messages.find((m) => m.type === 'REDACT_RESULT');

    expect(scanMsg?.type).toBe('SCAN_RESULT');
    if (scanMsg?.type === 'SCAN_RESULT') {
      expect(scanMsg.scan.isMocked).toBe(false);
      expect(scanMsg.scan.counts.total).toBe(5);
    }

    expect(redactMsg?.type).toBe('REDACT_RESULT');
    if (redactMsg?.type === 'REDACT_RESULT') {
      expect(redactMsg.redaction.mapping).toHaveLength(5);
      expect(redactMsg.redaction.outputText).toContain('EMAIL_01');
      expect(redactMsg.redaction.outputText).toContain('CARD_01');
    }
    expect(handler.hasDocument()).toBe(true);
  });

  it('re-redacts stored document on REDACT_REQUEST and errors with NO_DOCUMENT after CLEAR', async () => {
    const messages: WorkerResponse[] = [];
    const handler = createWorkerHandler((msg) => messages.push(msg));

    await handler.handleMessage({
      type: 'SCAN_REQUEST',
      requestId: 1,
      source: 'text',
      content: 'Email alice@example.com',
      options: { ...DEFAULT_OPTIONS, mode: 'FULL' },
      scanOptions: DEFAULT_SCAN_OPTIONS,
    });

    await handler.handleMessage({
      type: 'REDACT_REQUEST',
      requestId: 2,
      options: { ...DEFAULT_OPTIONS, mode: 'PARTIAL' },
    });

    const redact2 = messages.find(
      (m) => m.type === 'REDACT_RESULT' && m.requestId === 2
    );
    expect(redact2?.type).toBe('REDACT_RESULT');
    if (redact2?.type === 'REDACT_RESULT') {
      expect(redact2.redaction.outputText).toBe('Email a***@example.com');
    }

    await handler.handleMessage({ type: 'CLEAR' });
    expect(handler.hasDocument()).toBe(false);

    await handler.handleMessage({
      type: 'REDACT_REQUEST',
      requestId: 3,
      options: DEFAULT_OPTIONS,
    });

    const err = messages.find(
      (m) => m.type === 'ERROR' && m.requestId === 3
    );
    expect(err?.type).toBe('ERROR');
    if (err?.type === 'ERROR') {
      expect(err.code).toBe('NO_DOCUMENT');
    }
  });

  it('aborts chunked scan cleanly when CANCEL is received mid-flight', async () => {
    const messages: WorkerResponse[] = [];
    const handler = createWorkerHandler((msg) => messages.push(msg), 1);

    const scanPromise = handler.handleMessage({
      type: 'SCAN_REQUEST',
      requestId: 10,
      source: 'text',
      content: 'a@b.com\nc@d.com\ne@f.com\ng@h.com',
      options: DEFAULT_OPTIONS,
      scanOptions: DEFAULT_SCAN_OPTIONS,
    });

    await handler.handleMessage({ type: 'CANCEL', requestId: 10 });
    await scanPromise;

    expect(messages.some((m) => m.type === 'SCAN_RESULT')).toBe(false);
    expect(messages.some((m) => m.type === 'REDACT_RESULT')).toBe(false);
  });
});
