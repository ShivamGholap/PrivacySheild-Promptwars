import { useMemo, useState } from 'react';
import { useSanitizer } from '@/state/SanitizerContext';
import { HighlightedText, type HighlightSpan } from './HighlightedText';

export function CsvTableView() {
  const { state } = useSanitizer();
  const { document, scan, redaction, options } = state;
  const [hoveredEntityId, setHoveredEntityId] = useState<string | null>(null);
  const [mobileSide, setMobileSide] = useState<'original' | 'sanitized'>('sanitized');

  const rows = useMemo(() => {
    if (!document || !redaction) return [];
    const grouped = new Map<
      number,
      {
        origCells: { segId: number; text: string; spans: HighlightSpan[] }[];
        sanCells: { segId: number; text: string; spans: HighlightSpan[]; changed: boolean }[];
      }
    >();

    const entitiesBySeg = new Map<number, HighlightSpan[]>();
    if (scan) {
      for (const ent of scan.entities) {
        const list = entitiesBySeg.get(ent.segmentId) ?? [];
        list.push({
          start: ent.start,
          end: ent.end,
          entityId: ent.id,
          type: ent.type,
          kept: !options.enabledTypes[ent.type],
        });
        entitiesBySeg.set(ent.segmentId, list);
      }
    }

    document.segments.forEach((seg, index) => {
      const redSeg = redaction.rows[index];
      const bucket = grouped.get(seg.row) ?? { origCells: [], sanCells: [] };
      bucket.origCells.push({
        segId: seg.id,
        text: seg.text,
        spans: entitiesBySeg.get(seg.id) ?? [],
      });
      bucket.sanCells.push({
        segId: seg.id,
        text: redSeg?.text ?? seg.text,
        spans: redSeg?.spans ?? [],
        changed: redSeg?.changed ?? false,
      });
      grouped.set(seg.row, bucket);
    });

    return Array.from(grouped.entries()).map(([rowIndex, data]) => ({
      rowIndex,
      ...data,
    }));
  }, [document, scan, redaction, options.enabledTypes]);

  if (!document || !redaction) return null;

  const headerRow = rows[0];
  const bodyRows = rows.slice(1);

  return (
    <div className="glass-panel glass-panel-tint-indigo overflow-hidden">
      <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-3 sm:hidden">
        <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-text-secondary)]">
          CSV Table View
        </span>
        <div className="pill-nav inline-flex p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setMobileSide('original')}
            className={`rounded-full px-3 py-1 ${
              mobileSide === 'original'
                ? 'bg-white/10 text-[var(--color-text-primary)]'
                : 'text-[var(--color-text-secondary)]'
            }`}
          >
            Original
          </button>
          <button
            type="button"
            onClick={() => setMobileSide('sanitized')}
            className={`rounded-full px-3 py-1 ${
              mobileSide === 'sanitized'
                ? 'bg-white/10 text-[var(--color-text-primary)]'
                : 'text-[var(--color-text-secondary)]'
            }`}
          >
            Sanitized
          </button>
        </div>
      </div>

      <div className="grid divide-y divide-white/[0.07] sm:grid-cols-2 sm:divide-x sm:divide-y-0">
        {/* Original CSV Table */}
        <div
          className={`overflow-x-auto bg-black/25 ${
            mobileSide === 'sanitized' ? 'hidden sm:block' : 'block'
          }`}
        >
          <div className="flex items-center gap-2 border-b border-white/[0.07] bg-white/[0.02] px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-secondary)]">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--glow-orange)]" aria-hidden="true" />
            <span>Original CSV</span>
          </div>
          <table className="w-full border-collapse text-left font-mono text-xs">
            {headerRow && (
              <thead className="sticky top-0 bg-[#0B0B10]/90 text-[var(--color-text-secondary)] backdrop-blur-md">
                <tr>
                  <th className="border-b border-white/[0.07] px-3 py-2.5 text-[var(--color-text-muted)]">#</th>
                  {headerRow.origCells.map((c) => (
                    <th key={c.segId} className="border-b border-white/[0.07] px-3 py-2.5">
                      {c.text}
                    </th>
                  ))}
                </tr>
              </thead>
            )}
            <tbody className="divide-y divide-white/[0.05]">
              {bodyRows.map((r) => (
                <tr key={r.rowIndex} className="transition-colors hover:bg-white/[0.03]">
                  <td className="px-3 py-2.5 text-[var(--color-text-muted)]">{r.rowIndex + 1}</td>
                  {r.origCells.map((c) => (
                    <td key={c.segId} className="whitespace-nowrap px-3 py-2.5 text-[var(--color-text-primary)]">
                      <HighlightedText
                        text={c.text}
                        spans={c.spans}
                        variant="original"
                        hoveredEntityId={hoveredEntityId}
                        activeEntityId={null}
                        onHoverEntity={setHoveredEntityId}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Sanitized CSV Table */}
        <div
          className={`overflow-x-auto bg-black/45 ${
            mobileSide === 'original' ? 'hidden sm:block' : 'block'
          }`}
        >
          <div className="flex items-center gap-2 border-b border-white/[0.07] bg-[#4ADE80]/[0.03] px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--color-status-local)]">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-status-local)]" aria-hidden="true" />
            <span>Sanitized CSV</span>
          </div>
          <table className="w-full border-collapse text-left font-mono text-xs">
            {headerRow && (
              <thead className="sticky top-0 bg-[#0B0B10]/90 text-[var(--color-text-secondary)] backdrop-blur-md">
                <tr>
                  <th className="border-b border-white/[0.07] px-3 py-2.5 text-[var(--color-text-muted)]">#</th>
                  {headerRow.sanCells.map((c) => (
                    <th key={c.segId} className="border-b border-white/[0.07] px-3 py-2.5">
                      {c.text}
                    </th>
                  ))}
                </tr>
              </thead>
            )}
            <tbody className="divide-y divide-white/[0.05]">
              {bodyRows.map((r) => (
                <tr key={r.rowIndex} className="transition-colors hover:bg-white/[0.03]">
                  <td className="px-3 py-2.5 text-[var(--color-text-muted)]">{r.rowIndex + 1}</td>
                  {r.sanCells.map((c) => (
                    <td
                      key={c.segId}
                      className={`whitespace-nowrap px-3 py-2.5 text-[var(--color-text-primary)] ${
                        c.changed ? 'bg-[#4ADE80]/[0.04]' : ''
                      }`}
                    >
                      <HighlightedText
                        text={c.text}
                        spans={c.spans}
                        variant="sanitized"
                        hoveredEntityId={hoveredEntityId}
                        activeEntityId={null}
                        onHoverEntity={setHoveredEntityId}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
