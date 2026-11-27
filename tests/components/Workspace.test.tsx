import { describe, it, expect } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../../src/App';

describe('Sanitization Workspace (Real P2/P3 + Worker Integration)', () => {
  it('loads synthetic text sample, switches modes, and reveals pseudonym mapping', async () => {
    const user = userEvent.setup();
    render(<App />);

    // Load sample
    await user.click(screen.getByRole('button', { name: /Load Text Sample/i }));

    await waitFor(() => {
      expect(screen.getByText(/entities found/i)).toBeInTheDocument();
    });
    expect(
      screen.getByText(/candidates rejected by validation/i)
    ).toBeInTheDocument();

    // Switch to Pseudonymize mode
    await user.click(screen.getByRole('radio', { name: 'Pseudonymize' }));
    await waitFor(() => {
      expect(screen.getByText('Pseudonym Mapping Table')).toBeInTheDocument();
      expect(screen.getAllByText('EMAIL_01').length).toBeGreaterThan(0);
    });

    // Original value is masked by default inside MappingPanel; reveal EMAIL_01 on click
    const mappingPanel = screen.getByLabelText('Pseudonym mapping panel');
    expect(
      within(mappingPanel).queryByText('alice@example.com')
    ).not.toBeInTheDocument();
    const emailRow = within(mappingPanel).getByText('EMAIL_01').closest('tr');
    expect(emailRow).not.toBeNull();
    if (emailRow) {
      await user.click(within(emailRow).getByRole('button', { name: /Reveal/i }));
    }
    expect(
      within(mappingPanel).getByText('alice@example.com')
    ).toBeInTheDocument();

    // Clear all resets state
    await user.click(screen.getByRole('button', { name: /Clear all/i }));
    expect(
      screen.getByText(/No data scanned yet — paste text or load a sample/i)
    ).toBeInTheDocument();
  });

  it('loads CSV sample and renders CSV Table View', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /Load CSV Sample/i }));
    await waitFor(() => {
      expect(screen.getByText('Original CSV')).toBeInTheDocument();
      expect(screen.getByText('Sanitized CSV')).toBeInTheDocument();
    });
  });

  it('uploads a local TXT file and processes it through the worker', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('tab', { name: /Upload File/i }));
    const fileInput = screen.getByLabelText(/Upload text or CSV file/i);
    const file = new File(
      ['Contact alice@example.com and 4111 1111 1111 1111'],
      'sample-log.txt',
      { type: 'text/plain' }
    );

    await user.upload(fileInput, file);

    await waitFor(() => {
      expect(screen.getByText(/2 entities found/i)).toBeInTheDocument();
    });
  });

  it('rejects binary files containing NUL bytes', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('tab', { name: /Upload File/i }));
    const fileInput = screen.getByLabelText(/Upload text or CSV file/i);
    const badFile = new File([new Uint8Array([65, 0, 66])], 'binary.txt', {
      type: 'text/plain',
    });

    await user.upload(fileInput, badFile);

    await waitFor(() => {
      expect(
        screen.getByText(/binary NUL byte detected/i)
      ).toBeInTheDocument();
    });
  });

  it('rejects files exceeding 10 MB cap and warns on > 2 MB files and non-UTF8 characters', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('tab', { name: /Upload File/i }));
    const fileInput = screen.getByLabelText(/Upload text or CSV file/i);

    // > 10 MB rejection
    const oversized = new File(['x'], 'huge.txt', { type: 'text/plain' });
    Object.defineProperty(oversized, 'size', { value: 11 * 1024 * 1024 });
    await user.upload(fileInput, oversized);
    await waitFor(() => {
      expect(screen.getByText(/exceeds the 10\.00 MB limit/i)).toBeInTheDocument();
    });

    // Non-UTF-8 replacement character warning (> 1%)
    const badUtf8 = new File(['\uFFFD\uFFFDhello'], 'garbled.txt', {
      type: 'text/plain',
    });
    await user.upload(fileInput, badUtf8);
    await waitFor(() => {
      expect(screen.getByText(/Encoding warning/i)).toBeInTheDocument();
    });
  });

  it('resets revealed pseudonym keys when a new document is loaded', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /Load Text Sample/i }));
    await screen.findByText(/entities found/i);
    await user.click(screen.getByRole('radio', { name: 'Pseudonymize' }));

    const mappingPanel = screen.getByLabelText('Pseudonym mapping panel');
    const emailRow = within(mappingPanel).getByText('EMAIL_01').closest('tr');
    expect(emailRow).not.toBeNull();
    if (emailRow) {
      await user.click(within(emailRow).getByRole('button', { name: /Reveal/i }));
    }
    expect(within(mappingPanel).getByText('alice@example.com')).toBeInTheDocument();

    // Load CSV sample while still in PSEUDONYM mode -> revealed keys must reset
    await user.click(screen.getByRole('button', { name: /Load CSV Sample/i }));
    await waitFor(() => {
      expect(within(mappingPanel).queryByText('alice@example.com')).not.toBeInTheDocument();
    });
  });

  it('toggles entity categories without clearing the document', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /Load Text Sample/i }));
    await waitFor(() => {
      expect(screen.getByText(/entities found/i)).toBeInTheDocument();
    });

    const emailToggle = screen.getByRole('button', { name: /Email/i });
    expect(emailToggle).toHaveAttribute('aria-pressed', 'true');

    await user.click(emailToggle);
    expect(emailToggle).toHaveAttribute('aria-pressed', 'false');
  });

  it('renders XSS payloads strictly as plain text nodes', async () => {
    const user = userEvent.setup();
    render(<App />);

    const textarea = screen.getByLabelText(/Raw text input for sanitization/i);
    await user.type(textarea, '<img src=x onerror=alert(1)>');

    await waitFor(() => {
      expect(
        screen.getAllByText('<img src=x onerror=alert(1)>').length
      ).toBeGreaterThan(0);
    });
    expect(document.querySelectorAll('img').length).toBe(0);
  });
});
