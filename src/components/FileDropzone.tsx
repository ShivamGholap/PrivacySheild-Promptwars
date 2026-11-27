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
        className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 text-center transition-all ${
          dragging
            ? 'border-amber-400/80 bg-amber-500/10 shadow-[0_0_24px_rgba(251,146,60,0.18)]'
            : 'border-white/15 bg-[#0B1120] hover:border-white/25'
        }`}
      >
        <UploadCloud
          className={`h-8 w-8 ${dragging ? 'text-amber-400' : 'text-[#94A3B8]'}`}
          aria-hidden="true"
        />
        <p className="mt-3 text-sm font-medium text-[#F8FAFC]">
          Drag and drop a <code className="text-amber-300">.txt</code> or{' '}
          <code className="text-amber-300">.csv</code> file here
        </p>
        <p className="mt-1 text-xs text-[#7C8BA1]">
          Processed locally in browser memory · Max{' '}
          {formatBytes(thresholds.maxFileSizeBytes)} (virtual preview above{' '}
          {formatBytes(thresholds.virtualPreviewBytes)})
        </p>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="mt-4 rounded-full border border-white/15 bg-white/[0.06] px-4 py-2 text-xs font-medium text-[#F8FAFC] transition-colors hover:bg-white/10 focus:outline-none focus:ring-2 focus:ring-amber-400"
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
        <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#0B1120] px-4 py-2.5 text-xs">
          <div className="flex items-center gap-2 text-[#F8FAFC]">
            <FileText className="h-4 w-4 text-amber-400" aria-hidden="true" />
            <span className="font-medium">{input.fileName}</span>
            <span className="text-[#7C8BA1]">({formatBytes(input.sizeBytes)})</span>
            {input.isVirtualPreview && (
              <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] text-amber-300">
                Read-only virtual preview
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => dispatch({ type: 'CLEAR_ALL' })}
            aria-label="Remove loaded file"
            className="rounded-lg p-1 text-[#94A3B8] hover:bg-white/10 hover:text-[#F8FAFC]"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {largeWarning && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
          <span>Large file — processing may take a few seconds.</span>
        </div>
      )}

      {inlineError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
          <span>{inlineError}</span>
        </div>
      )}
    </div>
  );
}
