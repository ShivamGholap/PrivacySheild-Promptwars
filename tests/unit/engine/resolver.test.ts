import { describe, it, expect } from 'vitest';
import { resolveSegmentOverlaps } from '../../../src/engine/resolver';
import { scanSegments } from '../../../src/engine/scan';
import type { CandidateEntity } from '../../../src/engine/types';

describe('Overlap Resolver', () => {
  it('prefers container over contained entity regardless of priority', () => {
    const email: CandidateEntity = {
      type: 'EMAIL',
      segmentId: 0,
      start: 0,
      end: 24,
      raw: '234567890124@example.com',
      canonicalKey: '234567890124@example.com',
      confidence: 'MEDIUM',
      validator: 'structure',
    };
    const aadhaar: CandidateEntity = {
      type: 'AADHAAR',
      segmentId: 0,
      start: 0,
      end: 12,
      raw: '234567890124',
      canonicalKey: '234567890124',
      confidence: 'HIGH',
      validator: 'verhoeff',
    };

    const resolved = resolveSegmentOverlaps([aadhaar, email]);
    expect(resolved).toHaveLength(1);
    expect(resolved[0]?.type).toBe('EMAIL');
  });

  it('prefers higher priority on partial overlap', () => {
    const phone: CandidateEntity = {
      type: 'PHONE',
      segmentId: 0,
      start: 5,
      end: 17,
      raw: '987654321012',
      canonicalKey: '9876543210',
      confidence: 'MEDIUM',
      validator: 'heuristic',
    };
    const pan: CandidateEntity = {
      type: 'PAN',
      segmentId: 0,
      start: 0,
      end: 10,
      raw: 'ABCPE1234F',
      canonicalKey: 'ABCPE1234F',
      confidence: 'MEDIUM',
      validator: 'structure',
    };

    const resolved = resolveSegmentOverlaps([phone, pan]);
    expect(resolved).toHaveLength(1);
    expect(resolved[0]?.type).toBe('PAN');
  });

  it('resolves real overlapping inputs via scanSegments', () => {
    const res = scanSegments([
      { id: 0, row: 0, col: null, text: 'Card 4111987654321114 and +919876543210' },
    ]);
    // +919876543210 must be PHONE (due to + rule)
    expect(res.entities.some((e) => e.type === 'PHONE' && e.raw === '+919876543210')).toBe(
      true
    );
  });
});
