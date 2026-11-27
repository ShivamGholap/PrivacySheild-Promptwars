import { describe, it, expect } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../../src/App';

describe('Analytics & Settings Screens', () => {
  it('displays dynamic scan & redaction metrics across TXT/CSV samples and clears history', async () => {
    const user = userEvent.setup();
    render(<App />);

    // Load text sample first
    await user.click(screen.getByRole('button', { name: /Load Text Sample/i }));
    await screen.findByText(/entities found/i);

    // Load CSV sample as second document in session
    await user.click(screen.getByRole('button', { name: /Load CSV Sample/i }));
    await waitFor(() => {
      expect(screen.getByText('Original CSV')).toBeInTheDocument();
    });

    // Navigate to Audit & Telemetry
    await user.click(screen.getByRole('button', { name: /Audit & Telemetry/i }));
    expect(
      screen.getByText(/Detection Breakdown by Entity Type/i)
    ).toBeInTheDocument();
    expect(screen.getByText('Entities Detected')).toBeInTheDocument();
    expect(screen.getByText('Entities Redacted')).toBeInTheDocument();
    expect(screen.getByText('Entities Retained')).toBeInTheDocument();
    expect(
      screen.getByText('Validation Candidates Rejected')
    ).toBeInTheDocument();
    expect(screen.getByText(/noisy-sample\.txt/i)).toBeInTheDocument();
    expect(screen.getByText(/noisy-sample\.csv/i)).toBeInTheDocument();

    // Clear audit history
    await user.click(screen.getByRole('button', { name: /Clear History/i }));
    expect(
      screen.getByText(/No scans recorded in this session yet/i)
    ).toBeInTheDocument();
  });

  it('updates redacted vs retained counts when an entity category is toggled off', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /Load Text Sample/i }));
    await screen.findByText(/entities found/i);

    // Disable Email entity category
    await user.click(screen.getByRole('button', { name: /Email/i }));

    await user.click(screen.getByRole('button', { name: /Audit & Telemetry/i }));
    const retainedRow = screen.getByText('Entities Retained').closest('div');
    expect(retainedRow).not.toBeNull();
    expect(retainedRow?.textContent).not.toContain('Entities Retained0');
  });

  it('allows toggling optional detection rules and file thresholds in Settings', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: 'Settings' }));

    const issuerCheckbox = screen.getByLabelText(
      /Require Known IIN Issuer Prefix/i
    ) as HTMLInputElement;
    expect(issuerCheckbox.checked).toBe(false);
    await user.click(issuerCheckbox);
    expect(issuerCheckbox.checked).toBe(true);

    // Reset defaults
    await user.click(screen.getByRole('button', { name: /Reset Defaults/i }));
    expect(issuerCheckbox.checked).toBe(false);
  });
});
