import { useState } from 'react';
import { Shield, Menu, X, HelpCircle } from 'lucide-react';
import { PrivacyBadge } from './PrivacyBadge';

export type NavSection = 'workspace' | 'analytics' | 'settings';

interface HeaderProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  onOpenAbout: () => void;
  detectionCount?: number;
}

const NAV_ITEMS: { id: NavSection; label: string }[] = [
  { id: 'workspace', label: 'Workspace' },
  { id: 'analytics', label: 'Audit & Telemetry' },
  { id: 'settings', label: 'Settings' },
];

export function Header({
  activeSection,
  onSelectSection,
  onOpenAbout,
  detectionCount = 0,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNavClick = (section: NavSection) => {
    onSelectSection(section);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-4 z-40 mx-auto w-full max-w-7xl px-4">
      <div className="flex items-center justify-between gap-3">
        {/* Brand Pill */}
        <div className="pill-nav flex items-center gap-2.5 px-3.5 py-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-[#FF6A2B]/25 via-white/[0.06] to-[#5B6CFF]/25 ring-1 ring-white/20 shadow-[0_0_16px_rgba(255,106,43,0.22)]">
            <Shield className="h-3.5 w-3.5 text-[var(--glow-orange)]" aria-hidden="true" />
          </div>
          <span className="text-sm font-semibold tracking-tight text-[var(--color-text-primary)]">
            PrivacyShield
          </span>
        </div>

        {/* Desktop Floating Centre Pill Navigation */}
        <nav
          aria-label="Primary navigation"
          className="pill-nav hidden items-center gap-1 p-1 lg:flex"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`pill-nav-tab inline-flex items-center gap-1.5 px-4 py-1.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-white/30 focus:ring-offset-2 focus:ring-offset-black ${
                  isActive ? 'pill-nav-tab-active' : ''
                }`}
              >
                <span>{item.label}</span>
                {item.id === 'analytics' && detectionCount > 0 && (
                  <span className="rounded-full border border-[#FF6A2B]/30 bg-[#FF6A2B]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[var(--glow-peach)]">
                    {detectionCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Right Controls Pill */}
        <div className="pill-nav flex items-center gap-2 px-2.5 py-1.5">
          <div className="hidden sm:block">
            <PrivacyBadge onClick={onOpenAbout} />
          </div>

          <button
            type="button"
            onClick={onOpenAbout}
            aria-label="About local processing and privacy verification"
            className="rounded-full p-1.5 text-[var(--color-text-secondary)] transition-colors hover:bg-white/10 hover:text-[var(--color-text-primary)] focus:outline-none focus:ring-2 focus:ring-white/30"
          >
            <HelpCircle className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileMenuOpen}
            className="rounded-full p-1.5 text-[var(--color-text-secondary)] transition-colors hover:bg-white/10 hover:text-[var(--color-text-primary)] focus:outline-none focus:ring-2 focus:ring-white/30 lg:hidden"
          >
            {mobileMenuOpen ? (
              <X className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Menu className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <nav
          aria-label="Mobile navigation"
          className="glass-panel mt-2 flex flex-col gap-1 p-3 lg:hidden"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex items-center justify-between rounded-full px-4 py-2 text-left text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-white/10 text-[var(--color-text-primary)]'
                    : 'text-[var(--color-text-secondary)] hover:bg-white/5 hover:text-[var(--color-text-primary)]'
                }`}
              >
                <span>{item.label}</span>
                {item.id === 'analytics' && detectionCount > 0 && (
                  <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs text-[var(--glow-peach)]">
                    {detectionCount}
                  </span>
                )}
              </button>
            );
          })}
          <div className="mt-2 border-t border-white/[0.06] pt-2 sm:hidden">
            <PrivacyBadge onClick={onOpenAbout} />
          </div>
        </nav>
      )}
    </header>
  );
}
