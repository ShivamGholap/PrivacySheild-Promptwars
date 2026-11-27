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
        className="glass-panel glass-panel-tint-orange flex flex-wrap items-center justify-between gap-4 px-5 py-4"
      >
        <div className="flex flex-wrap items-center gap-4">
          <h1
            id="dashboard-hero-heading"
            className="display-headline display-headline-gradient text-lg sm:text-xl"
          >
            Sanitize Sensitive PII in Real-Time
          </h1>
          <div className="hidden items-center gap-3 border-l border-white/[0.08] pl-4 text-xs text-[var(--color-text-secondary)] md:flex">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.07] bg-white/[0.03] px-2.5 py-0.5">
              PII Detected:{' '}
              <strong className="font-semibold text-[var(--color-text-primary)]">
                {scan ? scan.counts.total : 0}
              </strong>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.07] bg-white/[0.03] px-2.5 py-0.5">
              Decoys Rejected:{' '}
              <strong className="font-semibold text-[var(--color-text-primary)]">
                {scan ? scan.rejected.total : 0}
              </strong>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.07] bg-white/[0.03] px-2.5 py-0.5">
              Latency:{' '}
              <strong className="font-mono font-semibold text-[var(--color-text-primary)]">
                {scan ? `${scan.durationMs} ms` : '—'}
              </strong>
            </span>
            <span className="inline-flex items-center gap-1.5 text-[var(--color-status-local)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-status-local)]" aria-hidden="true" />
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
      className="py-5 sm:py-9"
    >
      <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.12] bg-white/[0.05] px-3.5 py-1.5 text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--glow-peach)] backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]">
            <ShieldCheck className="h-3.5 w-3.5 text-[var(--glow-orange)]" aria-hidden="true" />
            <span>Local Browser Sanitization · 6 PII Classes</span>
          </div>
          <h1
            id="dashboard-hero-heading"
            className="display-headline display-headline-gradient mt-6 max-w-3xl text-[2.75rem] leading-[0.98] sm:text-6xl lg:text-[4.5rem]"
          >
            Sanitize Sensitive PII in Real-Time
          </h1>
          <p className="mt-5 max-w-xl text-sm leading-relaxed text-[var(--color-text-secondary)] sm:text-base">
            Paste raw logs, support tickets, or upload a CSV dataset. Everything
            stays inside your browser—zero uploads, zero persistence.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 lg:pb-1">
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

      <div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        <div className="glass-stat glass-stat-accent-orange flex flex-col justify-between px-4 py-4 sm:px-5 sm:py-5">
          <div className="relative mb-3 flex items-center gap-2">
            <span className="stat-leader-line bg-[var(--glow-orange)]" aria-hidden="true" />
            <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-text-muted)]">
              PII Detected
            </p>
          </div>
          <p className="stat-value-light relative text-4xl font-medium sm:text-5xl">
            {scan ? scan.counts.total : 0}
          </p>
          <p className="relative mt-2 text-xs text-[var(--color-text-muted)]">
            {scan ? 'Across 6 entity classes' : 'Awaiting input'}
          </p>
        </div>

        <div className="glass-stat glass-stat-accent-indigo flex flex-col justify-between px-4 py-4 sm:px-5 sm:py-5">
          <div className="relative mb-3 flex items-center gap-2">
            <span className="stat-leader-line bg-[var(--glow-indigo)]" aria-hidden="true" />
            <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-text-muted)]">
              Decoys Rejected
            </p>
          </div>
          <p className="stat-value-light relative text-4xl font-medium sm:text-5xl">
            {scan ? scan.rejected.total : 0}
          </p>
          <p className="relative mt-2 text-xs text-[var(--color-text-muted)]">
            {scan ? 'Filtered false positives' : 'Checksum rules idle'}
          </p>
        </div>

        <div className="glass-stat glass-stat-accent-violet flex flex-col justify-between px-4 py-4 sm:px-5 sm:py-5">
          <div className="relative mb-3 flex items-center gap-2">
            <span className="stat-leader-line bg-[var(--glow-violet)]" aria-hidden="true" />
            <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-text-muted)]">
              Scan Latency
            </p>
          </div>
          <p className="stat-value-light relative text-4xl font-medium sm:text-5xl">
            {scan ? `${scan.durationMs} ms` : '—'}
          </p>
          <p className="relative mt-2 text-xs text-[var(--color-text-muted)]">
            {scan ? 'Mock service timing' : 'No scan executed'}
          </p>
        </div>

        <div className="glass-stat glass-stat-accent-emerald flex flex-col justify-between px-4 py-4 sm:px-5 sm:py-5">
          <div className="relative mb-3 flex items-center gap-2">
            <span className="stat-leader-line bg-[var(--color-status-local)]" aria-hidden="true" />
            <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-text-muted)]">
              Network Egress
            </p>
          </div>
          <p className="stat-value-light relative text-xl font-medium leading-tight text-[var(--color-status-local)] sm:text-2xl">
            None by design
          </p>
          <p className="relative mt-2 text-xs text-[var(--color-text-muted)]">
            Zero outbound calls by architecture
          </p>
        </div>
      </div>
    </section>
  );
}
