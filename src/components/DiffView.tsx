import { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Table2, AlignLeft } from 'lucide-react';
import { useSanitizer } from '@/state/SanitizerContext';
import { HighlightedText, type HighlightSpan } from './HighlightedText';
import { CsvTableView } from './CsvTableView';

export function DiffView() {
  const { state } = useSanitizer();
  const { document, scan, redaction, options } = state;
  const [hoveredEntityId, setHoveredEntityId] = useState<string | null>(null);
  const [activeJumpIdx, setActiveJumpIdx] = useState<number>(-1);
  const [mobileTab, setMobileTab] = useState<'original' | 'sanitized'>('sanitized');
  const [forceRawCsv, setForceRawCsv] = useState(false);

  const entityIds = useMemo(
    () => (scan ? scan.entities.map((e) => e.id) : []),
    [scan]
  );

  const activeEntityId =
    activeJumpIdx >= 0 && activeJumpIdx < entityIds.length
      ? (entityIds[activeJumpIdx] ?? null)
      : null;

  const jump = (delta: number) => {
    if (entityIds.length === 0) return;
    setActiveJumpIdx((prev) => {
      if (prev === -1) return delta > 0 ? 0 : entityIds.length - 1;
      return (prev + delta + entityIds.length) % entityIds.length;
    });
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'TEXTAREA' || tag === 'INPUT') return;
      if (e.key === 'j' || e.key === 'J') {
        jump(1);
      } else if (e.key === 'k' || e.key === 'K') {
        jump(-1);
      } else if (e.key === 'Escape') {
        setActiveJumpIdx(-1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (!document || !redaction) {
    return (
      <div className="glass-panel p-10 text-center">
        <p className="text-sm font-medium text-[var(--color-text-primary)]">
          Side-by-Side Diff Workspace
        </p>
        <p className="mt-1 text-xs text-[var(--color-text-muted)]">
          Paste text, upload a .txt/.csv file, or click &ldquo;Load Sample&rdquo;
          above to inspect original vs. sanitized output.
        </p>
      </div>
    );
  }

  if (document.kind === 'csv' && !forceRawCsv) {
    return (
      <div className="flex flex-col gap-3">
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setForceRawCsv(true)}
            className="btn-pill-ghost inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
          >
            <AlignLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Switch to Raw Cell Diff</span>
          </button>
        </div>
        <CsvTableView />
      </div>
    );
  }

  const entitiesBySeg = new Map<number, HighlightSpan[]>();
  if (scan) {
    for (const ent of scan.entities) {
      const list = entitiesBySeg.get(ent.segmentId) ?? [];
      list.push({
        start: ent.start,
        end: ent.end,
        entityId: ent.id,
        type: ent.type,
        tooltip: `${ent.type} · ${ent.validator} · ${ent.confidence} confidence`,
        kept: !options.enabledTypes[ent.type],
      });
      entitiesBySeg.set(ent.segmentId, list);
    }
  }

  return (
    <section
      aria-label="Side-by-side diff viewer"
      className="glass-panel glass-panel-tint-indigo overflow-hidden"
    >
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] bg-white/[0.02] px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-text-secondary)]">
            Side-by-Side Diff
          </span>
          {document.kind === 'csv' && (
            <button
              type="button"
              onClick={() => setForceRawCsv(false)}
              className="btn-pill-ghost inline-flex items-center gap-1 px-2.5 py-1 text-[11px]"
            >
              <Table2 className="h-3 w-3" aria-hidden="true" />
              <span>CSV Table</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          {/* Mobile Tab Switcher */}
          <div className="pill-nav inline-flex p-0.5 text-xs sm:hidden">
            <button
              type="button"
              onClick={() => setMobileTab('original')}
              className={`rounded-full px-3 py-1 ${
                mobileTab === 'original'
                  ? 'bg-white/10 text-[var(--color-text-primary)]'
                  : 'text-[var(--color-text-secondary)]'
              }`}
            >
              Original
            </button>
            <button
              type="button"
              onClick={() => setMobileTab('sanitized')}
              className={`rounded-full px-3 py-1 ${
                mobileTab === 'sanitized'
                  ? 'bg-white/10 text-[var(--color-text-primary)]'
                  : 'text-[var(--color-text-secondary)]'
              }`}
            >
              Sanitized
            </button>
          </div>

          {entityIds.length > 0 && (
            <div className="flex items-center gap-1.5 text-xs text-[var(--color-text-secondary)]">
              <button
                type="button"
                onClick={() => jump(-1)}
                aria-label="Previous detection (K)"
                title="Previous detection (K)"
                className="rounded-full border border-white/[0.08] bg-white/[0.04] p-1.5 hover:bg-white/10 hover:text-[var(--color-text-primary)]"
              >
                <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <span className="font-mono text-[11px]">
                {activeJumpIdx >= 0 ? activeJumpIdx + 1 : 0}/{entityIds.length}
              </span>
              <button
                type="button"
                onClick={() => jump(1)}
                aria-label="Next detection (J)"
                title="Next detection (J)"
                className="rounded-full border border-white/[0.08] bg-white/[0.04] p-1.5 hover:bg-white/10 hover:text-[var(--color-text-primary)]"
              >
                <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Column Headers (Desktop) */}
      <div className="hidden grid-cols-2 border-b border-white/[0.06] bg-white/[0.015] text-[11px] font-medium uppercase tracking-wider sm:grid">
        <div className="border-r border-white/[0.06] px-4 py-2 text-[var(--color-text-secondary)]">
          Original Source
        </div>
        <div className="px-4 py-2 text-[var(--color-status-local)]">Sanitized Output</div>
      </div>

      {/* Row-Aligned Grid */}
      <div className="max-h-[460px] divide-y divide-white/[0.04] overflow-y-auto font-mono text-xs">
        {document.segments.map((seg, idx) => {
          const redRow = redaction.rows[idx];
          const origSpans = entitiesBySeg.get(seg.id) ?? [];
          const sanSpans = redRow?.spans ?? [];
          const changed = redRow?.changed ?? false;

          return (
            <div
              key={seg.id}
              className={`grid grid-cols-1 sm:grid-cols-2 ${
                changed ? 'bg-white/[0.02]' : ''
              }`}
            >
              {/* Original Cell */}
              <div
                role="region"
                aria-label="Original text"
                className={`flex gap-3 border-white/[0.06] bg-black/40 px-3 py-2 sm:border-r ${
                  mobileTab === 'sanitized' ? 'hidden sm:flex' : 'flex'
                }`}
              >
                <span className="w-8 shrink-0 select-none text-right text-[var(--color-text-muted)]">
                  {seg.row + 1}
                </span>
                <div className="min-w-0 flex-1 break-words text-[var(--color-text-primary)]">
                  <HighlightedText
                    text={seg.text}
                    spans={origSpans}
                    variant="original"
                    hoveredEntityId={hoveredEntityId}
                    activeEntityId={activeEntityId}
                    onHoverEntity={setHoveredEntityId}
                  />
                </div>
              </div>

              {/* Sanitized Cell */}
              <div
                role="region"
                aria-label="Sanitized text"
                className={`flex gap-3 bg-black/60 px-3 py-2 ${
                  mobileTab === 'original' ? 'hidden sm:flex' : 'flex'
                }`}
              >
                <span className="w-8 shrink-0 select-none text-right text-[var(--color-text-muted)]">
                  {seg.row + 1}
                </span>
                <div className="min-w-0 flex-1 break-words text-[var(--color-text-primary)]">
                  <HighlightedText
                    text={redRow?.text ?? seg.text}
                    spans={sanSpans}
                    variant="sanitized"
                    hoveredEntityId={hoveredEntityId}
                    activeEntityId={activeEntityId}
                    onHoverEntity={setHoveredEntityId}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
