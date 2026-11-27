import { useState } from 'react';
import { Terminal } from 'lucide-react';
import { SanitizerProvider, useSanitizer } from './state/SanitizerContext';
import { Header, type NavSection } from './components/Header';
import { DashboardHero } from './components/DashboardHero';
import { InputPanel } from './components/InputPanel';
import { ControlsBar } from './components/ControlsBar';
import { AuditBar } from './components/AuditBar';
import { DiffView } from './components/DiffView';
import { MappingPanel } from './components/MappingPanel';
import { AnalyticsScreen } from './components/AnalyticsScreen';
import { SettingsScreen } from './components/SettingsScreen';
import { AboutModal } from './components/AboutModal';
import { Toast } from './components/Toast';

function AppContent() {
  const { state, dispatch } = useSanitizer();
  const [activeSection, setActiveSection] = useState<NavSection>('workspace');
  const [aboutOpen, setAboutOpen] = useState(false);
  const hasData = Boolean(state.input.text || state.document);

  return (
    <div className="relative flex min-h-screen flex-col bg-[var(--color-canvas)] text-[var(--color-text-primary)]">
      <div
        className={`cyber-glow-bg ${hasData ? 'cyber-glow-bg--dimmed' : ''}`}
        aria-hidden="true"
      >
        <div className="cyber-grid-overlay" />
        <div className="cyber-glow-orb-primary" />
        <div className="cyber-glow-orb-secondary" />
        <div className="cyber-glow-orb-tertiary" />
      </div>

      <Header
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        onOpenAbout={() => setAboutOpen(true)}
        detectionCount={state.scan?.counts.total ?? 0}
      />

      <main className="relative z-10 mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-7 sm:px-6 sm:py-8">
        {activeSection === 'workspace' && (
          <>
            <DashboardHero />
            <InputPanel />
            <ControlsBar />
            <AuditBar />
            <DiffView />
            <MappingPanel />
          </>
        )}

        {activeSection === 'analytics' && <AnalyticsScreen />}

        {activeSection === 'settings' && <SettingsScreen />}
      </main>

      <footer className="relative z-10 mx-auto w-full max-w-7xl border-t border-white/[0.06] px-4 py-5 text-xs text-[var(--color-text-muted)] sm:px-6">
        <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
          <span className="leading-relaxed">
            PrivacyShield detects 6 pattern types (Email, Phone, IP, PAN,
            Aadhaar, Credit Card). Does not detect names or addresses. Always
            review output before sharing.
          </span>
          <span className="inline-flex shrink-0 items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1 font-mono text-[11px] text-[var(--color-text-secondary)]">
            <Terminal className="h-3.5 w-3.5 text-[var(--glow-orange)]" aria-hidden="true" />
            v1.0.0-rc (Local Web Worker Engine)
          </span>
        </div>
      </footer>

      <AboutModal open={aboutOpen} onClose={() => setAboutOpen(false)} />
      <Toast
        toast={state.toast}
        onDismiss={() => dispatch({ type: 'DISMISS_TOAST' })}
      />
    </div>
  );
}

export function App() {
  return (
    <SanitizerProvider>
      <AppContent />
    </SanitizerProvider>
  );
}

export default App;
