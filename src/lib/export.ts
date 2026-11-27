import type { DocumentKind } from '@/state/types';

export function buildSanitizedFileName(
  fileName: string | null,
  kind: DocumentKind
): string {
  if (!fileName) {
    return kind === 'csv' ? 'sanitized.csv' : 'sanitized.txt';
  }
  const dotIndex = fileName.lastIndexOf('.');
  if (dotIndex <= 0) {
    return `${fileName}.sanitized.${kind === 'csv' ? 'csv' : 'txt'}`;
  }
  const base = fileName.slice(0, dotIndex);
  const ext = fileName.slice(dotIndex + 1);
  return `${base}.sanitized.${ext}`;
}

export function downloadSanitizedText(
  content: string,
  fileName: string | null,
  kind: DocumentKind
): string {
  const targetName = buildSanitizedFileName(fileName, kind);
  const mime = kind === 'csv' ? 'text/csv;charset=utf-8' : 'text/plain;charset=utf-8';
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);

  try {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = targetName;
    anchor.className = 'hidden';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  } finally {
    URL.revokeObjectURL(url);
  }

  return targetName;
}

export async function copyToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.className = 'sr-only';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
