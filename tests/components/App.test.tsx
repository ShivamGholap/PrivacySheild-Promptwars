import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../../src/App';

describe('App Shell & Navigation', () => {
  it('renders the PrivacyShield header and local processing badge', () => {
    render(<App />);
    expect(screen.getByText('PrivacyShield')).toBeInTheDocument();
    expect(screen.getAllByText('Processed Locally').length).toBeGreaterThan(0);
    expect(
      screen.getByRole('heading', { name: /Sanitize Sensitive PII in Real-Time/i })
    ).toBeInTheDocument();
  });

  it('switches sections using primary navigation', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: 'Audit & Telemetry' }));
    expect(
      screen.getByRole('heading', { name: /Audit & Telemetry/i })
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Settings' }));
    expect(
      screen.getByRole('heading', { name: /Settings & Detection Rules/i })
    ).toBeInTheDocument();
  });

  it('opens and closes the local processing verification modal', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(
      screen.getByRole('button', {
        name: /About local processing and privacy verification/i,
      })
    );
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(
      screen.getByText(/Local Processing & Privacy Verification/i)
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
