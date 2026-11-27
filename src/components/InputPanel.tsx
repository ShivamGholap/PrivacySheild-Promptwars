import { useState } from 'react';
import { Trash2, FileText, Upload, ChevronDown } from 'lucide-react';
import { useSanitizer } from '@/state/SanitizerContext';
import { FileDropzone } from './FileDropzone';
import { MOCK_CSV_SAMPLE, MOCK_TEXT_SAMPLE } from '@/lib/mockSamples';
import { formatBytes } from '@/lib/config';

export function InputPanel() {
  const { state, dispatch } = useSanitizer();
  const { input } = state;
  const [activeTab, setActiveTab] = useState<'paste' | 'upload'>('paste');
  const [sampleMenuOpen, setSampleMenuOpen] = useState(false);

  const handleTextChange = (value: string) => {
    const sizeBytes = new Blob([value]).size;
    if (sizeBytes > state.thresholds.maxFileSizeBytes) {
      dispatch({
        type: 'SHOW_TOAST',
        payload: {
          text: `Pasted text exceeds the ${formatBytes(state.thresholds.maxFileSizeBytes)} limit.`,
          tone: 'error',
        },
      });
      return;
    }

    dispatch({
      type: 'SET_INPUT',
      payload: {
        text: value,
        kind: 'text',
        fileName: null,
        sizeBytes,
      },
    });
  };

  const handleLoadSample = (kind: 'text' | 'csv') => {
    const content = kind === 'csv' ? MOCK_CSV_SAMPLE : MOCK_TEXT_SAMPLE;
    setSampleMenuOpen(false);
    setActiveTab('paste');
    dispatch({
      type: 'SET_INPUT',
      payload: {
        text: content,
        kind,
        fileName: kind === 'csv' ? 'noisy-sample.csv' : 'noisy-sample.txt',
        sizeBytes: new Blob([content]).size,
      },
    });
  };

  const hasData = Boolean(state.input.text || state.document);

  return (
    <section
      aria-label="Input panel"
      className="glass-panel p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Input Mode Tabs */}
        <div
          role="tablist"
          aria-label="Input method"
          className="pill-nav inline-flex p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'paste'}
            onClick={() => setActiveTab('paste')}
            className={`pill-nav-tab inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium ${
              activeTab === 'paste' ? 'pill-nav-tab-active' : ''
            }`}
          >
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Paste Text</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'upload'}
            onClick={() => setActiveTab('upload')}
            className={`pill-nav-tab inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium ${
              activeTab === 'upload' ? 'pill-nav-tab-active' : ''
            }`}
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Upload File</span>
          </button>
        </div>

        {/* Sample Loader & Clear */}
        <div className="flex items-center gap-2">
          <div className="relative">
            <button
              type="button"
              onClick={() => setSampleMenuOpen((prev) => !prev)}
              aria-expanded={sampleMenuOpen}
              className="btn-pill-secondary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-white/30"
            >
              <span>Load Sample</span>
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            {sampleMenuOpen && (
              <div className="ps-glass-panel absolute right-0 z-20 mt-2 w-44 rounded-2xl p-1.5 shadow-2xl">
                <button
                  type="button"
                  onClick={() => handleLoadSample('text')}
                  className="w-full rounded-xl px-3 py-2 text-left text-xs text-[var(--color-text-primary)] transition-colors hover:bg-white/10"
                >
                  Text Sample (.txt)
                </button>
                <button
                  type="button"
                  onClick={() => handleLoadSample('csv')}
                  className="w-full rounded-xl px-3 py-2 text-left text-xs text-[var(--color-text-primary)] transition-colors hover:bg-white/10"
                >
                  CSV Sample (.csv)
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={!input.text}
            onClick={() => dispatch({ type: 'CLEAR_ALL' })}
            className="btn-pill-ghost inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-rose-300 hover:border-rose-400/30 hover:bg-rose-500/10 hover:text-rose-200 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Clear all</span>
          </button>
        </div>
      </div>

      <div className="mt-3.5">
        {activeTab === 'paste' ? (
          input.isVirtualPreview ? (
            <div className="rounded-2xl border border-white/[0.08] bg-black/35 p-4">
              <div className="flex items-center justify-between text-xs text-[var(--glow-peach)]">
                <span>
                  Virtual read-only preview active ({formatBytes(input.sizeBytes)}{' '}
                  exceeds {formatBytes(state.thresholds.virtualPreviewBytes)}{' '}
                  threshold).
                </span>
                <span className="font-mono text-[var(--color-text-secondary)]">
                  {input.fileName}
                </span>
              </div>
              <pre className="mt-3 max-h-40 overflow-auto font-mono text-xs text-[var(--color-text-secondary)]">
                {input.text.slice(0, 2000)}
                {input.text.length > 2000 ? '\n… (truncated in input preview; full content shown in DiffView)' : ''}
              </pre>
            </div>
          ) : (
            <textarea
              value={input.text}
              onChange={(e) => handleTextChange(e.target.value)}
              rows={hasData ? 3 : 5}
              aria-label="Raw text input for sanitization"
              placeholder="Paste raw text, server logs, or support tickets here, or click 'Load Sample'..."
              className="w-full resize-y rounded-2xl border border-white/[0.08] bg-black/35 p-4 font-mono text-xs leading-relaxed text-[var(--color-text-primary)] placeholder-[var(--color-text-muted)] shadow-[inset_0_2px_10px_rgba(0,0,0,0.45)] transition-colors focus:border-[var(--color-border-glow)] focus:outline-none focus:ring-2 focus:ring-[#FF6A2B]/20"
            />
          )
        ) : (
          <FileDropzone />
        )}
      </div>
    </section>
  );
}
