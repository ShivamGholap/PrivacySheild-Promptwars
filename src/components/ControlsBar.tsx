import {
  Mail,
  Phone,
  Network,
  Hash,
  Fingerprint,
  CreditCard,
} from 'lucide-react';
import { useSanitizer } from '@/state/SanitizerContext';
import { ENTITY_META, ENTITY_ORDER } from '@/lib/config';
import type { EntityType, RedactionMode } from '@/state/types';

const ENTITY_ICONS: Record<EntityType, typeof Mail> = {
  EMAIL: Mail,
  PHONE: Phone,
  IP_ADDRESS: Network,
  PAN: Hash,
  AADHAAR: Fingerprint,
  CREDIT_CARD: CreditCard,
};

const MODES: { id: RedactionMode; label: string }[] = [
  { id: 'FULL', label: 'Full Mask' },
  { id: 'PARTIAL', label: 'Partial Mask' },
  { id: 'PSEUDONYM', label: 'Pseudonymize' },
];

export function ControlsBar() {
  const { state, dispatch } = useSanitizer();
  const { options, scan } = state;
  const hasDocument = state.status === 'ready';

  return (
    <section
      aria-label="Redaction controls"
      className="glass-panel flex flex-col gap-3 px-5 py-3.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        {/* Mode Selector (Segmented Pill) */}
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-text-muted)]">
            Mode
          </span>
          <div
            role="radiogroup"
            aria-label="Redaction mode"
            className="pill-nav inline-flex p-1"
          >
            {MODES.map((m) => {
              const active = options.mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => dispatch({ type: 'SET_MODE', payload: m.id })}
                  className={`rounded-full px-4 py-1 text-xs font-medium transition-all focus:outline-none focus:ring-2 focus:ring-white/30 ${
                    active
                      ? 'border border-[var(--color-border-glow)] bg-gradient-to-b from-white/[0.12] to-white/[0.05] text-[var(--color-text-primary)] shadow-[0_0_16px_rgba(255,106,43,0.18)]'
                      : 'border border-transparent text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Full Mask Label Option */}
        {options.mode === 'FULL' && (
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-white/[0.07] bg-white/[0.025] px-3 py-1 text-xs text-[var(--color-text-secondary)] transition-colors hover:border-white/[0.15] hover:text-[var(--color-text-primary)]">
            <input
              type="checkbox"
              checked={options.labelledFullMask}
              onChange={(e) =>
                dispatch({
                  type: 'UPDATE_OPTIONS',
                  payload: { labelledFullMask: e.target.checked },
                })
              }
              className="h-3.5 w-3.5 rounded border-white/25 bg-black accent-[#FF6A2B]"
            />
            <span>Include entity type in [REDACTED:TYPE]</span>
          </label>
        )}
      </div>

      {/* 6 Entity Category Toggle Chips */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-1 text-[11px] font-medium uppercase tracking-wider text-[var(--color-text-muted)]">
          Entities
        </span>
        {ENTITY_ORDER.map((type) => {
          const meta = ENTITY_META[type];
          const Icon = ENTITY_ICONS[type];
          const enabled = options.enabledTypes[type];
          const count = scan ? scan.counts[type] : 0;

          return (
            <button
              key={type}
              type="button"
              aria-pressed={enabled}
              onClick={() =>
                dispatch({ type: 'TOGGLE_ENTITY_TYPE', payload: type })
              }
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-all hover:-translate-y-px focus:outline-none focus:ring-2 focus:ring-white/30 ${
                enabled
                  ? `${meta.chipActiveClass} shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]`
                  : 'border-white/[0.06] bg-white/[0.02] text-[var(--color-text-muted)] opacity-60 hover:opacity-100'
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{meta.shortLabel}</span>
              <span
                className={`ml-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold ring-1 ring-inset ring-white/10 ${
                  hasDocument ? 'bg-black/45' : 'bg-black/25'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
