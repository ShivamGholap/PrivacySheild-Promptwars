import type { ReactNode } from 'react';
import { ENTITY_META } from '@/lib/config';
import type { EntityType } from '@/state/types';

export interface HighlightSpan {
  start: number;
  end: number;
  entityId: string;
  type: EntityType;
  tooltip?: string;
  kept?: boolean;
}

interface HighlightedTextProps {
  text: string;
  spans: HighlightSpan[];
  variant: 'original' | 'sanitized';
  hoveredEntityId: string | null;
  activeEntityId: string | null;
  onHoverEntity: (id: string | null) => void;
}

export function HighlightedText({
  text,
  spans,
  variant,
  hoveredEntityId,
  activeEntityId,
  onHoverEntity,
}: HighlightedTextProps) {
  if (spans.length === 0) {
    return <span>{text || '\u00A0'}</span>;
  }

  const sorted = [...spans].sort((a, b) => a.start - b.start);
  const nodes: ReactNode[] = [];
  let cursor = 0;

  sorted.forEach((span, idx) => {
    if (span.start > cursor) {
      nodes.push(
        <span key={`plain-${idx}`}>{text.slice(cursor, span.start)}</span>
      );
    }

    const meta = ENTITY_META[span.type];
    const isHighlighted =
      hoveredEntityId === span.entityId || activeEntityId === span.entityId;
    const slice = text.slice(span.start, span.end);

    nodes.push(
      <mark
        key={`ent-${span.entityId}-${idx}`}
        data-entity-id={span.entityId}
        title={span.tooltip ?? meta.label}
        onMouseEnter={() => onHoverEntity(span.entityId)}
        onMouseLeave={() => onHoverEntity(null)}
        className={`inline rounded-md px-1.5 py-0.5 font-mono text-xs transition-all ${
          span.kept
            ? 'border border-dashed border-white/30 bg-white/5 text-[var(--color-text-secondary)]'
            : variant === 'original'
              ? `${meta.bgClass} ${meta.textClass} ${meta.borderClass}`
              : `border border-dashed border-white/25 ${meta.bgClass} ${meta.textClass}`
        } ${isHighlighted ? 'ring-2 ring-[var(--glow-peach)] shadow-[0_0_12px_rgba(255,179,138,0.28)]' : ''}`}
      >
        {slice}
      </mark>
    );

    cursor = span.end;
  });

  if (cursor < text.length) {
    nodes.push(<span key="tail">{text.slice(cursor)}</span>);
  }

  return <>{nodes}</>;
}
