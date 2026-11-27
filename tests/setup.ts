import '@testing-library/jest-dom/vitest';
import { beforeAll, afterAll, vi } from 'vitest';

// Runtime Network Isolation Trap:
// Fails any test immediately if application code attempts to invoke network APIs.
const originalFetch = globalThis.fetch;

beforeAll(() => {
  globalThis.fetch = vi.fn(() => {
    throw new Error('SECURITY VIOLATION: Network egress via fetch() is strictly prohibited.');
  }) as unknown as typeof fetch;
});

afterAll(() => {
  globalThis.fetch = originalFetch;
});
