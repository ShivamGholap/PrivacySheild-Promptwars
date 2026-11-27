import { ENTITY_META } from '@/lib/config';
import type { EntityType, PseudonymMappingEntry } from '../types';

function maskCanonicalPreview(type: EntityType, canonicalKey: string): string {
  if (type === 'EMAIL') {
    const atIdx = canonicalKey.indexOf('@');
    if (atIdx > 0) {
      const local = canonicalKey.slice(0, atIdx);
      const domain = canonicalKey.slice(atIdx + 1);
      return `${local.slice(0, 1)}•••••@${domain}`;
    }
    return '•••••';
  }
  if (canonicalKey.length <= 4) {
    return '••••';
  }
  return `${'•'.repeat(Math.min(8, canonicalKey.length - 4))}${canonicalKey.slice(-4)}`;
}

/**
 * Volatile, in-memory pseudonym mapping store scoped to a single redaction
 * pass or active document session. Never persists to browser storage.
 */
export class PseudonymStore {
  private counters: Record<EntityType, number> = {
    EMAIL: 0,
    PHONE: 0,
    IP_ADDRESS: 0,
    PAN: 0,
    AADHAAR: 0,
    CREDIT_CARD: 0,
  };

  private lookup = new Map<string, PseudonymMappingEntry>();

  /**
   * Returns the deterministic pseudonym for `(type, canonicalKey)` within this
   * store's scope, creating one if this entity has not been seen yet.
   */
  getOrCreate(type: EntityType, canonicalKey: string): string {
    const key = `${type}:${canonicalKey}`;
    const existing = this.lookup.get(key);
    if (existing) {
      existing.occurrences += 1;
      return existing.placeholder;
    }

    this.counters[type] += 1;
    const num = String(this.counters[type]).padStart(2, '0');
    const prefix = ENTITY_META[type].pseudonymPrefix;
    const placeholder = `${prefix}_${num}`;

    this.lookup.set(key, {
      placeholder,
      type,
      canonicalKey,
      maskedPreview: maskCanonicalPreview(type, canonicalKey),
      occurrences: 1,
    });

    return placeholder;
  }

  /**
   * Returns a snapshot of all pseudonym mappings in deterministic
   * first-appearance order.
   */
  entries(): PseudonymMappingEntry[] {
    return Array.from(this.lookup.values()).map((entry) => ({ ...entry }));
  }

  /**
   * Number of distinct entities mapped in this store.
   */
  size(): number {
    return this.lookup.size;
  }

  /**
   * Clears all volatile mappings and resets per-type counters.
   */
  clear(): void {
    this.lookup.clear();
    this.counters = {
      EMAIL: 0,
      PHONE: 0,
      IP_ADDRESS: 0,
      PAN: 0,
      AADHAAR: 0,
      CREDIT_CARD: 0,
    };
  }
}
