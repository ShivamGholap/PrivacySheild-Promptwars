import { Lock } from 'lucide-react';

interface PrivacyBadgeProps {
  onClick?: () => void;
}

export function PrivacyBadge({ onClick }: PrivacyBadgeProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-300 shadow-[0_0_14px_rgba(16,185,129,0.2)] transition-colors hover:bg-emerald-500/20 focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:ring-offset-2 focus:ring-offset-[#030712]"
      title="Everything runs locally in your browser. Click to view verification details."
    >
      <span className="relative flex h-2 w-2" aria-hidden="true">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75 motion-reduce:animate-none" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
      </span>
      <Lock className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
      <span>Processed Locally</span>
    </button>
  );
}
