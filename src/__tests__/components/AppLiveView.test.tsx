import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import App from '../../App';

/** Most controls live behind the ≡ menu on the new main screen. */
async function openMenu() {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: /Open menu/i }));
  });
  const op = screen.queryByRole('radio', { name: /Operator/i });
  if (op) {
    await act(async () => {
      fireEvent.click(op);
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Open menu/i }));
    });
  }
  const toggle = screen.getByRole('button', { name: /Audio & Display Options/i });
  if (toggle.getAttribute('aria-expanded') !== 'true') {
    await act(async () => {
      fireEvent.click(toggle);
    });
  }
}

describe('App Live Teleprompter & Stage Controls', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('renders application header and main controls cleanly', async () => {
    await act(async () => {
      render(<App />);
    });
    expect(screen.getByText(/SanctuaryVoice/i)).toBeInTheDocument();
    expect(screen.getByText(/Tap to Listen/i)).toBeInTheDocument();
  });

  it('allows switching display styles between Reading and Review, and remembers the choice', async () => {
    await act(async () => {
      render(<App />);
    });

    await openMenu();
    const readingBtn = screen.getByTitle(/Reading view/i);
    const reviewBtn = screen.getByTitle(/Review view/i);

    expect(readingBtn).toBeInTheDocument();
    expect(reviewBtn).toBeInTheDocument();
    // The removed "Live" teleprompter mode should no longer be offered.
    expect(screen.queryByTitle(/Teleprompter/i)).not.toBeInTheDocument();

    // Reading is the default.
    expect(readingBtn).toHaveClass('bg-sky-500');

    // Switch to Review and verify active highlight + persistence.
    await act(async () => {
      fireEvent.click(reviewBtn);
    });
    expect(reviewBtn).toHaveClass('bg-sky-500');
    expect(localStorage.getItem('sanctuary_voice_display_style_v1')).toBe('cards');

    // Switch back to Reading.
    await act(async () => {
      fireEvent.click(readingBtn);
    });
    expect(readingBtn).toHaveClass('bg-sky-500');
    expect(localStorage.getItem('sanctuary_voice_display_style_v1')).toBe('continuous');
  });

  it('opens and closes the Voice Channel selection bottom sheet', async () => {
    await act(async () => {
      render(<App />);
    });

    // Open ≡, then the Stage voices row
    await openMenu();
    const voiceChannelPill = screen.getByTitle(/Click to select stage voice channel/i);
    expect(voiceChannelPill).toBeInTheDocument();
    
    await act(async () => {
      fireEvent.click(voiceChannelPill);
    });

    // Verify modal elements
    expect(screen.getByText(/Stage Voice Channel/i)).toBeInTheDocument();
    expect(screen.getByText(/All Voices \(Combined Stream\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Auto-Follow Active Voice/i)).toBeInTheDocument();
    // The cramped 2-Window split option was removed; the unified color-coded stream
    // ("All Voices") is the readable two-way view now, so split must NOT be offered.
    expect(screen.queryByText(/2-Window Split View/i)).not.toBeInTheDocument();

    // Close with Close button
    const closeBtn = screen.getByTitle(/Close channel selector/i);
    await act(async () => {
      fireEvent.click(closeBtn);
    });

    await waitFor(() => {
      expect(screen.queryByText(/Stage Voice Channel/i)).not.toBeInTheDocument();
    });
  });

  it('supports selecting different voice channels in bottom sheet', async () => {
    await act(async () => {
      render(<App />);
    });

    await openMenu();
    const voiceChannelPill = screen.getByTitle(/Click to select stage voice channel/i);
    await act(async () => {
      fireEvent.click(voiceChannelPill);
    });

    // Select Auto-Follow
    const autoFollowOption = screen.getByRole('button', { name: /Auto-Follow Active Voice/i });
    await act(async () => {
      fireEvent.click(autoFollowOption);
    });

    // Modal closes and trigger updates
    await waitFor(() => {
      expect(screen.queryByText(/Stage Voice Channel/i)).not.toBeInTheDocument();
    });
    await openMenu();
    expect(screen.getByTitle(/Click to select stage voice channel/i)).toHaveTextContent(/Auto-Follow/i);
  });

  it('opens Settings modal and responds to Escape key', async () => {
    await act(async () => {
      render(<App />);
    });

    // Open settings modal (≡ → Advanced settings)
    await openMenu();
    const settingsBtn = screen.getByTitle(/Settings & Pre-Paid Minutes/i);
    await act(async () => {
      fireEvent.click(settingsBtn);
    });

    expect(screen.getByText(/AI Engines, Earphone Voice & Token Credits/i)).toBeInTheDocument();

    // Press Escape to dismiss
    await act(async () => {
      fireEvent.keyDown(window, { key: 'Escape' });
    });

    await waitFor(() => {
      expect(screen.queryByText(/AI Engines, Earphone Voice & Token Credits/i)).not.toBeInTheDocument();
    });
  });
});
