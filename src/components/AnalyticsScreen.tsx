import { BarChart3, Download, Trash2, ShieldCheck, Activity } from 'lucide-react';
import { useSanitizer } from '@/state/SanitizerContext';
import { ENTITY_META, ENTITY_ORDER } from '@/lib/config';
import { buildAuditReport } from '@/lib/audit';
import { downloadSanitizedText } from '@/lib/export';

export function AnalyticsScreen() {
  const { state, dispatch } = useSanitizer();
  const { scan, redaction, auditHistory } = state;

  const totalCandidates = scan
    ? scan.counts.total + scan.rejected.total
    : 0;

  const handleExportAuditReport = () => {
    const report = buildAuditReport(scan, redaction, auditHistory);
    const json = JSON.stringify(report, null, 2);
    downloadSanitizedText(json, 'privacyshield-audit-report.json', 'text');
    dispatch({
      type: 'SHOW_TOAST',
      payload: {
        text: 'Exported aggregate audit report (no PII or mappings included).',
        tone: 'success',
      },
    });
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Header Row */}
      <div className="glass-panel glass-panel-tint-orange flex flex-wrap items-center justify-between gap-4 p-6">
        <div>
          <h1 className="display-headline display-headline-gradient flex items-center gap-3 text-2xl sm:text-3xl">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#FF6A2B]/35 bg-[#FF6A2B]/15 shadow-[0_0_20px_rgba(255,106,43,0.22)]">
              <BarChart3 className="h-4 w-4 text-[var(--glow-orange)]" aria-hidden="true" />
            </span>
            <span>Audit &amp; Telemetry</span>
          </h1>
          <p className="mt-1.5 text-sm text-[var(--color-text-secondary)]">
            Dynamic detection counts, checksum rejection funnel, and volatile
            session audit history.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            disabled={!scan && auditHistory.length === 0}
            onClick={handleExportAuditReport}
            className="btn-pill-primary inline-flex items-center gap-2 px-4 py-2 text-xs disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export Audit Report</span>
          </button>
          <button
            type="button"
            disabled={auditHistory.length === 0}
            onClick={() => dispatch({ type: 'CLEAR_AUDIT_HISTORY' })}
            className="btn-pill-ghost inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-rose-300 hover:border-rose-400/30 hover:bg-rose-500/10 hover:text-rose-200 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Clear History</span>
          </button>
        </div>
      </div>

      {/* Breakdown & Funnel */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Entity Distribution */}
        <section
          aria-label="Entity distribution"
          className="glass-panel p-6"
        >
          <h2 className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-text-muted)]">
            Detection Breakdown by Entity Type
          </h2>
          <div className="mt-5 flex flex-col gap-4">
            {ENTITY_ORDER.map((type) => {
              const meta = ENTITY_META[type];
              const count = scan ? scan.counts[type] : 0;
              const pct =
                scan && scan.counts.total > 0
                  ? Math.round((count / scan.counts.total) * 100)
                  : 0;

              return (
                <div key={type} className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className={`font-medium ${meta.textClass}`}>
                      {meta.label}
                    </span>
                    <span className="font-mono text-[var(--color-text-primary)]">
                      {count} ({pct}%)
                    </span>
                  </div>
                  <div className={`w-full ${meta.textClass}`}>
                    <svg
                      viewBox="0 0 100 4"
                      preserveAspectRatio="none"
                      className="h-2 w-full overflow-hidden rounded-full bg-white/[0.06]"
                      aria-hidden="true"
                    >
                      <rect
                        x="0"
                        y="0"
                        width={pct}
                        height="4"
                        rx="2"
                        className="fill-current transition-all duration-300"
                      />
                    </svg>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Validation Funnel & Latency */}
        <div className="flex flex-col gap-6">
          <section
            aria-label="Validation precision funnel"
            className="glass-panel glass-panel-tint-indigo p-6"
          >
            <h2 className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-wider text-[var(--color-text-muted)]">
              <ShieldCheck className="h-4 w-4 text-[var(--color-status-local)]" aria-hidden="true" />
              <span>Validation Precision Funnel</span>
            </h2>
            <div className="mt-4 divide-y divide-white/[0.06] font-mono text-xs">
              <div className="flex justify-between py-2.5">
                <span className="text-[var(--color-text-secondary)]">Total Candidates Evaluated</span>
                <span className="font-semibold text-[var(--color-text-primary)]">
                  {totalCandidates}
                </span>
              </div>
              <div className="flex justify-between py-2.5">
                <span className="text-[var(--color-status-local)]">Entities Detected</span>
                <span className="font-semibold text-[var(--color-status-local)]">
                  {scan ? scan.counts.total : 0}
                </span>
              </div>
              <div className="flex justify-between py-2.5">
                <span className="text-[var(--color-text-primary)]">Entities Redacted</span>
                <span className="font-semibold text-[var(--color-text-primary)]">
                  {redaction ? redaction.stats.replaced.total : 0}
                </span>
              </div>
              <div className="flex justify-between py-2.5">
                <span className="text-[var(--color-text-secondary)]">Entities Retained</span>
                <span className="font-semibold text-[var(--color-text-secondary)]">
                  {redaction ? redaction.stats.kept.total : 0}
                </span>
              </div>
              <div className="flex justify-between py-2.5">
                <span className="text-[var(--glow-peach)]">Validation Candidates Rejected</span>
                <span className="font-semibold text-[var(--glow-peach)]">
                  {scan ? scan.rejected.total : 0}
                </span>
              </div>
            </div>
          </section>

          <section
            aria-label="Performance telemetry"
            className="glass-panel p-6"
          >
            <h2 className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-wider text-[var(--color-text-muted)]">
              <Activity className="h-4 w-4 text-[var(--glow-indigo)]" aria-hidden="true" />
              <span>Execution Telemetry</span>
            </h2>
            <div className="mt-5 grid grid-cols-3 gap-4">
              <div className="rounded-2xl border border-white/[0.07] bg-white/[0.025] p-3.5">
                <div className="mb-2 flex items-center gap-2">
                  <span className="stat-leader-line bg-[var(--glow-orange)]" aria-hidden="true" />
                  <p className="text-[11px] text-[var(--color-text-muted)]">Scan</p>
                </div>
                <p className="stat-value-light font-mono text-xl sm:text-2xl">
                  {scan ? `${scan.durationMs} ms` : '—'}
                </p>
              </div>
              <div className="rounded-2xl border border-white/[0.07] bg-white/[0.025] p-3.5">
                <div className="mb-2 flex items-center gap-2">
                  <span className="stat-leader-line bg-[var(--glow-indigo)]" aria-hidden="true" />
                  <p className="text-[11px] text-[var(--color-text-muted)]">Redact</p>
                </div>
                <p className="stat-value-light font-mono text-xl sm:text-2xl">
                  {redaction ? `${redaction.durationMs} ms` : '—'}
                </p>
              </div>
              <div className="rounded-2xl border border-white/[0.07] bg-white/[0.025] p-3.5">
                <div className="mb-2 flex items-center gap-2">
                  <span className="stat-leader-line bg-[var(--glow-violet)]" aria-hidden="true" />
                  <p className="text-[11px] text-[var(--color-text-muted)]">Segments</p>
                </div>
                <p className="stat-value-light font-mono text-xl sm:text-2xl">
                  {scan ? scan.segmentCount : 0}
                </p>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Session Audit History */}
      <section
        aria-label="Session audit history"
        className="glass-panel p-6"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-text-muted)]">
            Session Audit History (Aggregate Only · Volatile Memory)
          </h2>
          <span className="text-xs text-[var(--color-text-muted)]">
            {auditHistory.length} event(s)
          </span>
        </div>

        {auditHistory.length === 0 ? (
          <p className="mt-4 text-xs text-[var(--color-text-muted)]">
            No scans recorded in this session yet.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto rounded-2xl border border-white/[0.08] bg-black/25">
            <table className="w-full border-collapse text-left font-mono text-xs">
              <thead className="bg-white/[0.03] text-[var(--color-text-secondary)]">
                <tr>
                  <th className="border-b border-white/[0.07] px-4 py-3">Time</th>
                  <th className="border-b border-white/[0.07] px-4 py-3">Source</th>
                  <th className="border-b border-white/[0.07] px-4 py-3">Format</th>
                  <th className="border-b border-white/[0.07] px-4 py-3">Detected</th>
                  <th className="border-b border-white/[0.07] px-4 py-3">Redacted</th>
                  <th className="border-b border-white/[0.07] px-4 py-3">Retained</th>
                  <th className="border-b border-white/[0.07] px-4 py-3">Rejected</th>
                  <th className="border-b border-white/[0.07] px-4 py-3">Mode</th>
                  <th className="border-b border-white/[0.07] px-4 py-3">Latency</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {auditHistory.map((entry) => (
                  <tr key={entry.id} className="transition-colors hover:bg-white/[0.03]">
                    <td className="px-4 py-3 text-[var(--color-text-muted)]">{entry.timestamp}</td>
                    <td className="px-4 py-3 text-[var(--color-text-primary)]">{entry.sourceLabel}</td>
                    <td className="px-4 py-3 uppercase text-[var(--color-text-secondary)]">
                      <span className="rounded-full border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 text-[10px]">
                        {entry.kind}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-semibold text-[var(--color-status-local)]">
                      {entry.totalEntities}
                    </td>
                    <td className="px-4 py-3 text-[var(--color-text-primary)]">
                      {entry.redactedCount}
                    </td>
                    <td className="px-4 py-3 text-[var(--color-text-secondary)]">
                      {entry.retainedCount}
                    </td>
                    <td className="px-4 py-3 text-[var(--glow-peach)]">
                      {entry.rejectedCount}
                    </td>
                    <td className="px-4 py-3 text-[var(--color-text-secondary)]">{entry.mode}</td>
                    <td className="px-4 py-3 text-[var(--color-text-secondary)]">
                      {entry.durationMs} ms
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
