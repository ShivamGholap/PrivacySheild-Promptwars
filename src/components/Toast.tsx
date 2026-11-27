import { useEffect } from 'react';
import { X, CheckCircle2, AlertTriangle, Info, AlertOctagon } from 'lucide-react';
import type { ToastMessage } from '@/state/types';

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

const TONE_STYLES: Record<
  ToastMessage['tone'],
  { border: string; icon: typeof Info; iconColor: string }
> = {
  info: {
    border: 'border-[#5B6CFF]/40',
    icon: Info,
    iconColor: 'text-[var(--glow-indigo)]',
  },
  success: {
    border: 'border-[#4ADE80]/40',
    icon: CheckCircle2,
    iconColor: 'text-[var(--color-status-local)]',
  },
  warning: {
    border: 'border-[#FF6A2B]/40',
    icon: AlertTriangle,
    iconColor: 'text-[var(--glow-orange)]',
  },
  error: {
    border: 'border-rose-500/40',
    icon: AlertOctagon,
    iconColor: 'text-rose-400',
  },
};

export function Toast({ toast, onDismiss }: ToastProps) {
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(onDismiss, 4000);
    return () => clearTimeout(timer);
  }, [toast, onDismiss]);

  if (!toast) return null;

  const style = TONE_STYLES[toast.tone];
  const Icon = style.icon;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`ps-glass-panel fixed bottom-20 right-4 z-50 flex max-w-sm items-center gap-3 rounded-2xl border px-4 py-3 text-sm text-[var(--color-text-primary)] shadow-2xl sm:bottom-6 ${style.border}`}
    >
      <Icon className={`h-4 w-4 shrink-0 ${style.iconColor}`} aria-hidden="true" />
      <span className="flex-1 text-xs leading-relaxed sm:text-sm">{toast.text}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="rounded-full p-1 text-[var(--color-text-secondary)] transition-colors hover:bg-white/10 hover:text-[var(--color-text-primary)]"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}
