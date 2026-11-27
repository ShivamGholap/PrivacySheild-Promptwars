import { useEffect, useRef } from 'react';
import { Lock, ShieldAlert, Terminal, X } from 'lucide-react';

interface AboutModalProps {
  open: boolean;
  onClose: () => void;
}

export function AboutModal({ open, onClose }: AboutModalProps) {
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    closeBtnRef.current?.focus();

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('keydown', handleKey);
      previousFocusRef.current?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="about-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="ps-glass-panel w-full max-w-xl rounded-2xl p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5 text-emerald-400">
            <Lock className="h-5 w-5" aria-hidden="true" />
            <h2
              id="about-modal-title"
              className="text-lg font-semibold text-[#F8FAFC]"
            >
              Local Processing &amp; Privacy Verification
            </h2>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-white/10 hover:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-white/30"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-[#94A3B8]">
          All text and file processing happens strictly inside your browser. No
          document content, detected PII, or pseudonym mappings are stored
          persistently or transmitted to any server.
        </p>

        <div className="mt-4 rounded-xl border border-white/10 bg-[#0B1120] p-4 text-xs text-[#94A3B8]">
          <p className="flex items-center gap-1.5 font-semibold text-[#F8FAFC]">
            <Terminal className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
            How to verify independently:
          </p>
          <ol className="mt-2 list-inside list-decimal space-y-1.5">
            <li>
              Open browser DevTools (<kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[#F8FAFC]">F12</kbd>) and switch to the <strong>Network</strong> tab.
            </li>
            <li>
              Enable <strong>Offline</strong> mode or clear the network log.
            </li>
            <li>
              Load a sample, switch redaction modes, and download output—zero outbound requests occur.
            </li>
          </ol>
        </div>

        <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-200">
          <p className="flex items-center gap-1.5 font-semibold text-amber-100">
            <ShieldAlert className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
            Detection Scope &amp; Limitations
          </p>
          <p className="mt-1.5 leading-relaxed">
            PrivacyShield detects 6 pattern-based entities: Email, Phone, IP
            Address (v4/v6), Indian PAN, Indian Aadhaar, and Credit Card
            numbers. It does <strong>not</strong> detect person names, physical
            addresses, or dates of birth. Checksum validation (Luhn/Verhoeff)
            verifies format validity, not whether an identifier is active or
            issued. Always review sanitized output before sharing.
          </p>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-gradient-to-r from-orange-500 to-amber-500 px-5 py-2 text-sm font-semibold text-slate-950 transition-all hover:from-orange-400 hover:to-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
