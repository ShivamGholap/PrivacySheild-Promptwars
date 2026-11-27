import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_OPTIONS } from '@/lib/config';
import { DEFAULT_SCAN_OPTIONS } from '@/engine/config';
import { createWorkerClient } from '@/worker/workerClient';

describe('P4 Worker Client', () => {
  it('ignores stale responses when a newer scan supersedes an earlier requestId', async () => {
    const onScanResult = vi.fn();
    const onRedactResult = vi.fn();
    const onError = vi.fn();

    const client = createWorkerClient(
      {
        onScanResult,
        onRedactResult,
        onError,
      },
      { useWorker: false }
    );

    const req1 = client.scan(
      'text',
      'first@example.com',
      DEFAULT_OPTIONS,
      DEFAULT_SCAN_OPTIONS
    );
    const req2 = client.scan(
      'text',
      'second@example.com',
      DEFAULT_OPTIONS,
      DEFAULT_SCAN_OPTIONS
    );

    expect(req2).toBeGreaterThan(req1);

    await new Promise((r) => setTimeout(r, 30));

    expect(onScanResult).toHaveBeenCalledTimes(1);
    expect(onScanResult.mock.calls[0]?.[3]).toBe(req2);
    expect(onRedactResult).toHaveBeenCalledTimes(1);
    expect(onRedactResult.mock.calls[0]?.[1]).toBe(req2);
    expect(onError).not.toHaveBeenCalled();

    client.terminate();
  });

  it('terminates hung worker and surfaces ERROR on watchdog timeout', async () => {
    const terminateMock = vi.fn();
    const postMessageMock = vi.fn();

    class MockWorker {
      onmessage: ((e: MessageEvent) => void) | null = null;
      onerror: ((e: ErrorEvent) => void) | null = null;
      postMessage = postMessageMock;
      terminate = terminateMock;
    }

    vi.stubGlobal('Worker', MockWorker);

    const onError = vi.fn();
    const client = createWorkerClient(
      {
        onScanResult: vi.fn(),
        onRedactResult: vi.fn(),
        onError,
      },
      { useWorker: true, watchdogMs: 25 }
    );

    client.scan('text', 'alice@example.com', DEFAULT_OPTIONS, DEFAULT_SCAN_OPTIONS);
    expect(postMessageMock).toHaveBeenCalledTimes(1);

    await new Promise((r) => setTimeout(r, 60));

    expect(terminateMock).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledWith(
      'INTERNAL',
      'Processing timed out. Worker was reset.',
      1
    );

    client.terminate();
    vi.unstubAllGlobals();
  });

  it('recovers cleanly when worker emits an unhandled error event', () => {
    const terminateMock = vi.fn();
    const errorHandlers: Array<(e: ErrorEvent) => void> = [];

    class CrashWorker {
      onmessage: ((e: MessageEvent) => void) | null = null;
      set onerror(fn: ((e: ErrorEvent) => void) | null) {
        if (fn) errorHandlers.push(fn);
      }
      postMessage = vi.fn();
      terminate = terminateMock;
    }

    vi.stubGlobal('Worker', CrashWorker);

    const onError = vi.fn();
    const client = createWorkerClient(
      {
        onScanResult: vi.fn(),
        onRedactResult: vi.fn(),
        onError,
      },
      { useWorker: true, watchdogMs: 5000 }
    );

    client.scan('text', 'alice@example.com', DEFAULT_OPTIONS, DEFAULT_SCAN_OPTIONS);
    errorHandlers[0]?.({ message: 'Simulated crash' } as ErrorEvent);

    expect(onError).toHaveBeenCalledWith('INTERNAL', 'Simulated crash', 1);
    expect(terminateMock).toHaveBeenCalledTimes(1);

    client.terminate();
    vi.unstubAllGlobals();
  });
});
