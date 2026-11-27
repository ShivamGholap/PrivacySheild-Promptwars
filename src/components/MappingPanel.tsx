import { useEffect, useState } from 'react';
import { ChevronDown, ChevronRight, Eye, EyeOff, ShieldAlert } from 'lucide-react';
import { useSanitizer } from '@/state/SanitizerContext';
import { ENTITY_META } from '@/lib/config';

export function MappingPanel() {
  const { state } = useSanitizer();
  const { options, redaction } = state;
  const [expanded, setExpanded] = useState(true);
  const [revealedKeys, setRevealedKeys] = useState<Set<string>>(new Set());

  useEffect(() => {
    setRevealedKeys(new Set());
  }, [state.document, state.scan]);

  if (options.mode !== 'PSEUDONYM') {
    return null;
  }

  const entries = redaction?.mapping ?? [];

  const toggleReveal = (placeholder: string) => {
    setRevealedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(placeholder)) {
        next.delete(placeholder);
      } else {
        next.add(placeholder);
      }
      return next;
    });
  };

  return (
    <section
      aria-label="Pseudonym mapping panel"
      className="glass-panel overflow-hidden"
    >
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between px-5 py-3.5 text-left transition-colors hover:bg-white/[0.03]"
      >
        <div className="flex items-center gap-2">
          {expanded ? (
            <ChevronDown className="h-4 w-4 text-[var(--color-text-secondary)]" aria-hidden="true" />
          ) : (
            <ChevronRight className="h-4 w-4 text-[var(--color-text-secondary)]" aria-hidden="true" />
          )}
          <span className="text-sm font-medium text-[var(--color-text-primary)]">
            Pseudonym Mapping Table
          </span>
          <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-medium text-[var(--color-text-secondary)]">
            {entries.length} unique
          </span>
          <span className="text-xs text-[var(--color-text-muted)]">(Volatile memory only)</span>
        </div>
      </button>

      {expanded && (
        <div className="border-t border-white/[0.07] p-5">
          <div className="mb-4 flex items-center gap-2.5 rounded-2xl border border-[#FF6A2B]/25 bg-[#FF6A2B]/[0.07] px-4 py-2.5 text-xs text-[var(--glow-peach)]">
            <ShieldAlert className="h-4 w-4 shrink-0 text-[var(--glow-orange)]" aria-hidden="true" />
            <span>
              This table links placeholders back to real values in browser memory
              only. Original values are masked by default and are strictly excluded
              from exported audit reports.
            </span>
          </div>

          {entries.length === 0 ? (
            <p className="text-xs text-[var(--color-text-muted)]">
              No pseudonymized entities in the current document.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-white/[0.08] bg-black/25">
              <table className="w-full border-collapse text-left font-mono text-xs">
                <thead className="bg-white/[0.03] text-[var(--color-text-secondary)]">
                  <tr>
                    <th className="border-b border-white/[0.07] px-4 py-3">Token</th>
                    <th className="border-b border-white/[0.07] px-4 py-3">Type</th>
                    <th className="border-b border-white/[0.07] px-4 py-3">
                      Original Value
                    </th>
                    <th className="border-b border-white/[0.07] px-4 py-3">Count</th>
                    <th className="border-b border-white/[0.07] px-4 py-3 text-right">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {entries.map((entry) => {
                    const isRevealed = revealedKeys.has(entry.placeholder);
                    const meta = ENTITY_META[entry.type];
                    return (
                      <tr key={entry.placeholder} className="transition-colors hover:bg-white/[0.03]">
                        <td className="px-4 py-3 font-semibold text-[var(--color-text-primary)]">
                          {entry.placeholder}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-medium ${meta.chipActiveClass}`}>
                            {meta.shortLabel}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-[var(--color-text-secondary)]">
                          {isRevealed ? entry.canonicalKey : entry.maskedPreview}
                        </td>
                        <td className="px-4 py-3 text-[var(--color-text-primary)]">
                          {entry.occurrences}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => toggleReveal(entry.placeholder)}
                            className="btn-pill-ghost inline-flex items-center gap-1 px-2.5 py-1 text-[11px]"
                          >
                            {isRevealed ? (
                              <>
                                <EyeOff className="h-3 w-3" aria-hidden="true" />
                                <span>Hide</span>
                              </>
                            ) : (
                              <>
                                <Eye className="h-3 w-3" aria-hidden="true" />
                                <span>Reveal</span>
                              </>
                            )}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
