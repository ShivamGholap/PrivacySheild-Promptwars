import { Download, Copy, ShieldCheck } from 'lucide-react';
import { useSanitizer } from '@/state/SanitizerContext';
import { copyToClipboard, downloadSanitizedText } from '@/lib/export';

export function AuditBar() {
  const { state, dispatch } = useSanitizer();
  const { scan, redaction, input } = state;
  const hasOutput = Boolean(redaction && input.text.length > 0);

  const handleDownload = () => {
    if (!redaction) return;
    const savedName = downloadSanitizedText(
      redaction.outputText,
      input.fileName,
      input.kind
    );
    dispatch({
      type: 'SHOW_TOAST',
      payload: { text: `Downloaded ${savedName}`, tone: 'success' },
    });
  };

  const handleCopy = async () => {
    if (!redaction) return;
    const ok = await copyToClipboard(redaction.outputText);
    dispatch({
      type: 'SHOW_TOAST',
      payload: ok
        ? { text: 'Sanitized output copied to clipboard.', tone: 'success' }
        : {
            text: 'Clipboard access denied. Use Download instead.',
            tone: 'warning',
          },
    });
  };

  return (
    <section
      aria-label="Audit summary and export"
      className="glass-panel flex flex-wrap items-center justify-between gap-4 px-5 py-3"
    >
      <div
        aria-live="polite"
        className="flex flex-wrap items-center gap-3 text-xs text-[var(--color-text-secondary)]"
      >
        <ShieldCheck className="h-4 w-4 text-[var(--color-status-local)]" aria-hidden="true" />
        {state.status === 'scanning' ? (
          <span>
            Scanning locally in Web Worker
            {state.progress
              ? ` (${state.progress.processed}/${state.progress.total} segments)…`
              : '…'}
          </span>
        ) : scan ? (
          <>
            <span className="font-medium text-[var(--color-text-primary)]">
              {scan.counts.total} entities found
            </span>
            <span aria-hidden="true">·</span>
            <span>{scan.rejected.total} candidates rejected by validation</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{scan.durationMs} ms</span>
          </>
        ) : (
          <span>No data scanned yet — paste text or load a sample.</span>
        )}
      </div>

      <div className="flex items-center gap-2.5">
        <button
          type="button"
          disabled={!hasOutput}
          onClick={handleDownload}
          className="btn-pill-primary inline-flex items-center gap-2 px-4 py-1.5 text-xs disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Download</span>
        </button>

        <button
          type="button"
          disabled={!hasOutput}
          onClick={() => void handleCopy()}
          className="btn-pill-ghost inline-flex items-center gap-2 px-4 py-1.5 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Copy</span>
        </button>
      </div>
    </section>
  );
}
