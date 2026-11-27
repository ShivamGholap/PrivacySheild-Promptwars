import { Sparkles, FileSpreadsheet, ShieldCheck } from 'lucide-react';
import { useSanitizer } from '@/state/SanitizerContext';
import { MOCK_CSV_SAMPLE, MOCK_TEXT_SAMPLE } from '@/lib/mockSamples';

export function DashboardHero() {
  const { state, dispatch } = useSanitizer();
  const { scan } = state;
  const hasData = Boolean(state.input.text || state.document);

  const loadSample = (kind: 'text' | 'csv') => {
    const content = kind === 'csv' ? MOCK_CSV_SAMPLE : MOCK_TEXT_SAMPLE;
    dispatch({
      type: 'SET_INPUT',
      payload: {
        text: content,
        kind,
        fileName: kind === 'csv' ? 'noisy-sample.csv' : 'noisy-sample.txt',
        sizeBytes: new Blob([content]).size,
      },
    });
    dispatch({
      type: 'SHOW_TOAST',
      payload: {
        text: `Loaded synthetic ${kind.toUpperCase()} sample (mock scan active).`,
        tone: 'info',
      },
    });
  };

  if (hasData) {
    return (
      <section
        aria-labelledby="dashboard-hero-heading"
        className="glass-panel glass-panel-tint-orange flex flex-wrap items-center justify-between gap-4 px-5 py-3.5"
      >
        <div className="flex flex-wrap items-center gap-4">
          <h1
            id="dashboard-hero-heading"
            className="display-headline text-lg sm:text-xl"
          >
            Sanitize Sensitive PII in Real-Time
          </h1>
          <div className="hidden items-center gap-4 border-l border-white/[0.08] pl-4 text-xs text-[var(--color-text-secondary)] md:flex">
            <span>
              PII Detected:{' '}
              <strong className="font-medium text-[var(--color-text-primary)]">
                {scan ? scan.counts.total : 0}
              </strong>
            </span>
            <span>
              Decoys Rejected:{' '}
              <strong className="font-medium text-[var(--color-text-primary)]">
                {scan ? scan.rejected.total : 0}
              </strong>
            </span>
            <span>
              Latency:{' '}
              <strong className="font-medium text-[var(--color-text-primary)]">
                {scan ? `${scan.durationMs} ms` : '—'}
              </strong>
            </span>
            <span className="text-[var(--color-status-local)]">
              Network egress: none by design
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => loadSample('text')}
            className="btn-pill-primary inline-flex items-center gap-1.5 px-4 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-white/30"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Load Text Sample</span>
          </button>
          <button
            type="button"
            onClick={() => loadSample('csv')}
            className="btn-pill-secondary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-white/30"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-[var(--glow-peach)]" aria-hidden="true" />
            <span>Load CSV Sample</span>
          </button>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-labelledby="dashboard-hero-heading"
      className="py-4 sm:py-8"
    >
      <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.04] px-3.5 py-1 text-[11px] font-medium uppercase tracking-wider text-[var(--glow-peach)]">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Local Browser Sanitization · 6 PII Classes</span>
          </div>
          <h1
            id="dashboard-hero-heading"
            className="display-headline mt-5 text-4xl leading-[1.08] sm:text-5xl lg:text-6xl"
          >
            Sanitize Sensitive PII in Real-Time
          </h1>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-[var(--color-text-secondary)] sm:text-base">
            Paste raw logs, support tickets, or upload a CSV dataset. Everything
            stays inside your browser—zero uploads, zero persistence.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => loadSample('text')}
            className="btn-pill-primary inline-flex items-center gap-2 px-6 py-3 text-sm active:scale-95 focus:outline-none focus:ring-2 focus:ring-white/30 focus:ring-offset-2 focus:ring-offset-black"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>Load Text Sample</span>
          </button>
          <button
            type="button"
            onClick={() => loadSample('csv')}
            className="btn-pill-secondary inline-flex items-center gap-2 px-5 py-3 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-white/30"
          >
            <FileSpreadsheet className="h-4 w-4 text-[var(--glow-peach)]" aria-hidden="true" />
            <span>Load CSV Sample</span>
          </button>
        </div>
      </div>

      {/* Floating Open Stats (No boxed KPI cards) */}
      <div className="mt-10 grid grid-cols-2 gap-8 border-t border-white/[0.06] pt-8 sm:grid-cols-4">
        <div>
          <div className="mb-3 flex items-center gap-2">
            <span className="stat-leader-line" aria-hidden="true" />
            <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-text-muted)]">
              PII Detected
            </p>
          </div>
          <p className="stat-value-light text-4xl sm:text-5xl">
            {scan ? scan.counts.total : 0}
          </p>
          <p className="mt-2 text-xs text-[var(--color-text-muted)]">
            {scan ? 'Across 6 entity classes' : 'Awaiting input'}
          </p>
        </div>

        <div>
          <div className="mb-3 flex items-center gap-2">
            <span className="stat-leader-line" aria-hidden="true" />
            <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-text-muted)]">
              Decoys Rejected
            </p>
          </div>
          <p className="stat-value-light text-4xl sm:text-5xl">
            {scan ? scan.rejected.total : 0}
          </p>
          <p className="mt-2 text-xs text-[var(--color-text-muted)]">
            {scan ? 'Filtered false positives' : 'Checksum rules idle'}
          </p>
        </div>

        <div>
          <div className="mb-3 flex items-center gap-2">
            <span className="stat-leader-line" aria-hidden="true" />
            <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-text-muted)]">
              Scan Latency
            </p>
          </div>
          <p className="stat-value-light text-4xl sm:text-5xl">
            {scan ? `${scan.durationMs} ms` : '—'}
          </p>
          <p className="mt-2 text-xs text-[var(--color-text-muted)]">
            {scan ? 'Mock service timing' : 'No scan executed'}
          </p>
        </div>

        <div>
          <div className="mb-3 flex items-center gap-2">
            <span className="stat-leader-line" aria-hidden="true" />
            <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-text-muted)]">
              Network Egress
            </p>
          </div>
          <p className="stat-value-light text-2xl text-[var(--color-status-local)] sm:text-3xl">
            None by design
          </p>
          <p className="mt-2 text-xs text-[var(--color-text-muted)]">
            Zero outbound calls by architecture
          </p>
        </div>
      </div>
    </section>
  );
}
