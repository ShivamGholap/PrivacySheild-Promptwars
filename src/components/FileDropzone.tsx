import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { UploadCloud, FileText, AlertTriangle, X } from 'lucide-react';
import { useSanitizer } from '@/state/SanitizerContext';
import { formatBytes } from '@/lib/config';

async function readBlobBytes(blob: Blob): Promise<Uint8Array> {
  if (typeof blob.arrayBuffer === 'function') {
    return new Uint8Array(await blob.arrayBuffer());
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(blob);
  });
}

async function readFileAsText(file: File): Promise<string> {
  if (typeof file.text === 'function') {
    return file.text();
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file);
  });
}

export function FileDropzone() {
  const { state, dispatch } = useSanitizer();
  const { thresholds, input } = state;
  const [dragging, setDragging] = useState(false);
  const [inlineError, setInlineError] = useState<string | null>(null);
  const [largeWarning, setLargeWarning] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const processFile = async (file: File) => {
    setInlineError(null);
    setLargeWarning(false);

    const lower = file.name.toLowerCase();
    const isTxt = lower.endsWith('.txt');
    const isCsv = lower.endsWith('.csv');

    if (!isTxt && !isCsv) {
      setInlineError('Only .txt and .csv files are supported.');
      return;
    }

    if (file.size > thresholds.maxFileSizeBytes) {
      setInlineError(
        `File exceeds the ${formatBytes(thresholds.maxFileSizeBytes)} limit.`
      );
      return;
    }

    if (file.size > thresholds.largeFileWarningBytes) {
      setLargeWarning(true);
    }

    try {
      const bytes = await readBlobBytes(file.slice(0, 8192));
      if (bytes.includes(0)) {
        setInlineError("This doesn't look like a text file (binary NUL byte detected).");
        return;
      }

      const content = await readFileAsText(file);
      if (content.length > 0) {
        let replacementCount = 0;
        for (let i = 0; i < content.length; i += 1) {
          if (content.charCodeAt(i) === 0xfffd) {
            replacementCount += 1;
          }
        }
        if (replacementCount / content.length > 0.01) {
          dispatch({
            type: 'SHOW_TOAST',
            payload: {
              text: 'Encoding warning: file contains non-UTF-8 characters (replacement characters > 1%).',
              tone: 'warning',
            },
          });
        }
      }

      dispatch({
        type: 'SET_INPUT',
        payload: {
          text: content,
          kind: isCsv ? 'csv' : 'text',
          fileName: file.name,
          sizeBytes: file.size,
        },
      });
    } catch {
      setInlineError('Failed to read file from local disk.');
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) {
      void processFile(file);
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void processFile(file);
    }
    e.target.value = '';
  };

  return (
    <div className="flex flex-col gap-3">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition-all ${
          dragging
            ? 'border-[#FF6A2B]/75 bg-[#FF6A2B]/[0.08] shadow-[0_0_32px_rgba(255,106,43,0.18)]'
            : 'border-white/[0.12] bg-black/30 hover:border-white/[0.24] hover:bg-white/[0.02]'
        }`}
      >
        <div
          className={`flex h-12 w-12 items-center justify-center rounded-full border transition-all ${
            dragging
              ? 'border-[#FF6A2B]/50 bg-[#FF6A2B]/15 text-[var(--glow-orange)]'
              : 'border-white/[0.1] bg-white/[0.04] text-[var(--color-text-secondary)]'
          }`}
        >
          <UploadCloud className="h-6 w-6" aria-hidden="true" />
        </div>
        <p className="mt-3.5 text-sm font-medium text-[var(--color-text-primary)]">
          Drag and drop a <code className="rounded bg-white/[0.07] px-1.5 py-0.5 text-[var(--glow-peach)]">.txt</code> or{' '}
          <code className="rounded bg-white/[0.07] px-1.5 py-0.5 text-[var(--glow-peach)]">.csv</code> file here
        </p>
        <p className="mt-1.5 text-xs text-[var(--color-text-muted)]">
          Processed locally in browser memory · Max{' '}
          {formatBytes(thresholds.maxFileSizeBytes)} (virtual preview above{' '}
          {formatBytes(thresholds.virtualPreviewBytes)})
        </p>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="btn-pill-secondary mt-4 px-5 py-2 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-white/30"
        >
          Browse Local Files
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".txt,.csv,text/plain,text/csv"
          onChange={handleFileChange}
          aria-label="Upload text or CSV file"
          className="sr-only"
        />
      </div>

      {input.fileName && (
        <div className="flex items-center justify-between rounded-2xl border border-white/[0.08] bg-white/[0.03] px-4 py-2.5 text-xs">
          <div className="flex items-center gap-2 text-[var(--color-text-primary)]">
            <FileText className="h-4 w-4 text-[var(--glow-orange)]" aria-hidden="true" />
            <span className="font-medium">{input.fileName}</span>
            <span className="text-[var(--color-text-muted)]">({formatBytes(input.sizeBytes)})</span>
            {input.isVirtualPreview && (
              <span className="rounded-full border border-[#FF6A2B]/30 bg-[#FF6A2B]/15 px-2 py-0.5 text-[11px] text-[var(--glow-peach)]">
                Read-only virtual preview
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => dispatch({ type: 'CLEAR_ALL' })}
            aria-label="Remove loaded file"
            className="rounded-full p-1 text-[var(--color-text-secondary)] transition-colors hover:bg-white/10 hover:text-[var(--color-text-primary)]"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {largeWarning && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-2xl border border-[#FF6A2B]/35 bg-[#FF6A2B]/10 px-4 py-2.5 text-xs text-[var(--glow-peach)]"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-[var(--glow-orange)]" aria-hidden="true" />
          <span>Large file — processing may take a few seconds.</span>
        </div>
      )}

      {inlineError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-2xl border border-rose-500/35 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
          <span>{inlineError}</span>
        </div>
      )}
    </div>
  );
}
