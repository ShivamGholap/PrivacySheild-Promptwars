import { Sliders, RotateCcw, Lock, HardDrive } from 'lucide-react';
import { useSanitizer } from '@/state/SanitizerContext';
import { formatBytes } from '@/lib/config';

export function SettingsScreen() {
  const { state, dispatch } = useSanitizer();
  const { options, thresholds } = state;

  const handleReset = () => {
    dispatch({ type: 'RESET_SETTINGS' });
    dispatch({
      type: 'SHOW_TOAST',
      payload: { text: 'Settings restored to defaults.', tone: 'info' },
    });
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="glass-panel glass-panel-tint-orange flex flex-wrap items-center justify-between gap-4 p-6">
        <div>
          <h1 className="display-headline display-headline-gradient flex items-center gap-3 text-2xl sm:text-3xl">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#FF6A2B]/35 bg-[#FF6A2B]/15 shadow-[0_0_20px_rgba(255,106,43,0.22)]">
              <Sliders className="h-4 w-4 text-[var(--glow-orange)]" aria-hidden="true" />
            </span>
            <span>Settings &amp; Detection Rules</span>
          </h1>
          <p className="mt-1.5 text-sm text-[var(--color-text-secondary)]">
            Configure optional validation rules, file size limits, and export
            protections.
          </p>
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="btn-pill-ghost inline-flex items-center gap-2 px-4 py-2 text-xs font-medium"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Reset Defaults</span>
        </button>
      </div>

      {/* Detection Rules */}
      <section
        aria-label="Detection sensitivity rules"
        className="glass-panel p-6"
      >
        <h2 className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-text-muted)]">
          Detection &amp; Validation Rules
        </h2>

        <div className="mt-4 divide-y divide-white/[0.06]">
          <div className="flex items-center justify-between gap-4 py-4">
            <div>
              <p className="text-sm font-medium text-[var(--color-text-primary)]">
                Credit Card: Mandatory Luhn (Mod-10) Checksum
              </p>
              <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
                Always active to eliminate false positives on random 13–19 digit
                numbers.
              </p>
            </div>
            <span className="shrink-0 rounded-full border border-[#4ADE80]/30 bg-[#4ADE80]/10 px-3 py-1 text-[11px] font-semibold text-[var(--color-status-local)]">
              ALWAYS ON
            </span>
          </div>

          <label className="-mx-2 flex cursor-pointer items-center justify-between gap-4 rounded-2xl px-2 py-4 transition-colors hover:bg-white/[0.025]">
            <div>
              <p className="text-sm font-medium text-[var(--color-text-primary)]">
                Credit Card: Require Known IIN Issuer Prefix (Optional)
              </p>
              <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
                Disabled by default. When enabled, Luhn-valid numbers must also
                match Visa, Mastercard, Amex, Discover, Diners, JCB, or RuPay
                prefixes.
              </p>
            </div>
            <input
              type="checkbox"
              checked={options.requireIssuerPrefix}
              onChange={(e) =>
                dispatch({
                  type: 'UPDATE_OPTIONS',
                  payload: { requireIssuerPrefix: e.target.checked },
                })
              }
              className="h-4 w-4 shrink-0 rounded border-white/25 bg-black accent-[#FF6A2B]"
            />
          </label>

          <label className="-mx-2 flex cursor-pointer items-center justify-between gap-4 rounded-2xl px-2 py-4 transition-colors hover:bg-white/[0.025]">
            <div>
              <p className="text-sm font-medium text-[var(--color-text-primary)]">
                Strict Phone Mode
              </p>
              <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
                Requires country prefix, separators, or context keywords to
                reduce false positives on bare 10-digit order IDs.
              </p>
            </div>
            <input
              type="checkbox"
              checked={options.strictPhone}
              onChange={(e) =>
                dispatch({
                  type: 'UPDATE_OPTIONS',
                  payload: { strictPhone: e.target.checked },
                })
              }
              className="h-4 w-4 shrink-0 rounded border-white/25 bg-black accent-[#FF6A2B]"
            />
          </label>

          <label className="-mx-2 flex cursor-pointer items-center justify-between gap-4 rounded-2xl px-2 py-4 transition-colors hover:bg-white/[0.025]">
            <div>
              <p className="text-sm font-medium text-[var(--color-text-primary)]">
                CSV Formula Injection Protection
              </p>
              <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
                Prefixes exported CSV cells starting with =, +, -, or @ with a
                single quote to guard spreadsheet tools.
              </p>
            </div>
            <input
              type="checkbox"
              checked={options.csvFormulaProtection}
              onChange={(e) =>
                dispatch({
                  type: 'UPDATE_OPTIONS',
                  payload: { csvFormulaProtection: e.target.checked },
                })
              }
              className="h-4 w-4 shrink-0 rounded border-white/25 bg-black accent-[#FF6A2B]"
            />
          </label>
        </div>
      </section>

      {/* Configurable File Thresholds */}
      <section
        aria-label="Configurable file thresholds"
        className="glass-panel p-6"
      >
        <h2 className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-wider text-[var(--color-text-muted)]">
          <HardDrive className="h-4 w-4 text-[var(--glow-indigo)]" aria-hidden="true" />
          <span>Configurable File Handling Limits</span>
        </h2>

        <div className="mt-4 grid gap-6 sm:grid-cols-3">
          <div className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4 transition-colors hover:border-white/[0.16]">
            <label
              htmlFor="virtual-threshold-select"
              className="block text-xs font-medium text-[var(--color-text-secondary)]"
            >
              Virtual Viewer Threshold
            </label>
            <p className="stat-value-light mt-1 text-2xl">
              {formatBytes(thresholds.virtualPreviewBytes)}
            </p>
            <select
              id="virtual-threshold-select"
              value={thresholds.virtualPreviewBytes}
              onChange={(e) =>
                dispatch({
                  type: 'UPDATE_THRESHOLDS',
                  payload: { virtualPreviewBytes: Number(e.target.value) },
                })
              }
              className="mt-3 w-full rounded-full border border-white/[0.12] bg-[#0B0B10] px-3 py-1.5 text-xs text-[var(--color-text-primary)] transition-colors hover:border-white/25 focus:border-[var(--color-border-glow)] focus:outline-none focus:ring-1 focus:ring-white/25"
            >
              <option value={100 * 1024}>100 KB</option>
              <option value={200 * 1024}>200 KB (Default)</option>
              <option value={500 * 1024}>500 KB</option>
            </select>
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4 transition-colors hover:border-white/[0.16]">
            <label
              htmlFor="warning-threshold-select"
              className="block text-xs font-medium text-[var(--color-text-secondary)]"
            >
              Large File Warning
            </label>
            <p className="stat-value-light mt-1 text-2xl">
              {formatBytes(thresholds.largeFileWarningBytes)}
            </p>
            <select
              id="warning-threshold-select"
              value={thresholds.largeFileWarningBytes}
              onChange={(e) =>
                dispatch({
                  type: 'UPDATE_THRESHOLDS',
                  payload: { largeFileWarningBytes: Number(e.target.value) },
                })
              }
              className="mt-3 w-full rounded-full border border-white/[0.12] bg-[#0B0B10] px-3 py-1.5 text-xs text-[var(--color-text-primary)] transition-colors hover:border-white/25 focus:border-[var(--color-border-glow)] focus:outline-none focus:ring-1 focus:ring-white/25"
            >
              <option value={1 * 1024 * 1024}>1 MB</option>
              <option value={2 * 1024 * 1024}>2 MB (Default)</option>
              <option value={5 * 1024 * 1024}>5 MB</option>
            </select>
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4 transition-colors hover:border-white/[0.16]">
            <label
              htmlFor="max-file-select"
              className="block text-xs font-medium text-[var(--color-text-secondary)]"
            >
              Hard Rejection Cap
            </label>
            <p className="stat-value-light mt-1 text-2xl">
              {formatBytes(thresholds.maxFileSizeBytes)}
            </p>
            <select
              id="max-file-select"
              value={thresholds.maxFileSizeBytes}
              onChange={(e) =>
                dispatch({
                  type: 'UPDATE_THRESHOLDS',
                  payload: { maxFileSizeBytes: Number(e.target.value) },
                })
              }
              className="mt-3 w-full rounded-full border border-white/[0.12] bg-[#0B0B10] px-3 py-1.5 text-xs text-[var(--color-text-primary)] transition-colors hover:border-white/25 focus:border-[var(--color-border-glow)] focus:outline-none focus:ring-1 focus:ring-white/25"
            >
              <option value={5 * 1024 * 1024}>5 MB</option>
              <option value={10 * 1024 * 1024}>10 MB (Default)</option>
              <option value={20 * 1024 * 1024}>20 MB</option>
            </select>
          </div>
        </div>
      </section>

      {/* Local Architecture Summary */}
      <section
        aria-label="Local architecture posture"
        className="glass-panel glass-panel-tint-indigo p-6"
      >
        <h2 className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-wider text-[var(--color-status-local)]">
          <Lock className="h-4 w-4" aria-hidden="true" />
          <span>Local-Only Storage &amp; Network Posture</span>
        </h2>
        <div className="mt-3 grid gap-3 text-xs text-[var(--color-text-secondary)] sm:grid-cols-2">
          <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4">
            <span className="font-medium text-[var(--color-text-primary)]">CSP Policy:</span>{' '}
            <code className="text-[var(--color-status-local)]">connect-src &apos;none&apos;</code>
          </div>
          <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4">
            <span className="font-medium text-[var(--color-text-primary)]">Document Persistence:</span>{' '}
            Volatile Memory Only (0 bytes written to browser storage)
          </div>
        </div>
      </section>
    </div>
  );
}
