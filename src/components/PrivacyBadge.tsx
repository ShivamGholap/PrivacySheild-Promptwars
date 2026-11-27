import { Lock } from 'lucide-react';

interface PrivacyBadgeProps {
  onClick?: () => void;
}

export function PrivacyBadge({ onClick }: PrivacyBadgeProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-2 rounded-full border border-[#4ADE80]/30 bg-[#4ADE80]/10 px-3 py-1.5 text-xs font-medium text-[var(--color-status-local)] shadow-[0_0_16px_rgba(74,222,128,0.16)] transition-all hover:border-[#4ADE80]/50 hover:bg-[#4ADE80]/15 focus:outline-none focus:ring-2 focus:ring-[#4ADE80]/50 focus:ring-offset-2 focus:ring-offset-[var(--color-canvas)]"
      title="Everything runs locally in your browser. Click to view verification details."
    >
      <span className="relative flex h-2 w-2" aria-hidden="true">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#4ADE80] opacity-75 motion-reduce:animate-none" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-[#4ADE80]" />
      </span>
      <Lock className="h-3.5 w-3.5 text-[var(--color-status-local)]" aria-hidden="true" />
      <span>Processed Locally</span>
    </button>
  );
}
