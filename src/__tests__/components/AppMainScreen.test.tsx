import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import App from '../../App';
import { ScriptureVerseBlock } from '../../components/ScriptureVerseBlock';

describe('New main screen (Bard 2026-12-15 layout)', () => {
  beforeEach(() => localStorage.clear());

  it('sermon mode: "Pastor speaks → I want it in", no Speaker 1/2, Text / Audio / Both up front', async () => {
    await act(async () => {
      render(<App />);
    });
    expect(screen.getAllByText('Pastor speaks').length).toBeGreaterThan(0);
    expect(screen.getAllByText('I want it in').length).toBeGreaterThan(0);
    expect(screen.queryByRole('radiogroup', { name: /Who is talking/i })).not.toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /^Both$/ })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('button', { name: /Open menu/i })).toBeInTheDocument();
    // Old clutter is gone from the main screen.
    expect(screen.queryByText(/Face-to-face conversation/i)).not.toBeInTheDocument();
  });

  it('face-to-face mode brings back Speaker 1 / 2 and the neutral labels', async () => {
    await act(async () => {
      render(<App />);
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Open menu/i }));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('radio', { name: /Talk/ }));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Open menu/i }));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Audio & Display Options/i }));
    });
    await act(async () => {
      fireEvent.click(screen.getByText(/Face-to-face conversation/i));
    });
    expect(screen.getByRole('button', { name: /Talk \(person 1\)/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Talk \(person 2\)/i })).toBeInTheDocument();
  });

  it('Audio mode hides the text and says it is playing in the earphones; Text mode turns audio off', async () => {
    await act(async () => {
      render(<App />);
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('radio', { name: /^Audio$/ }));
    });
    expect(screen.getByText(/^Audio only$/)).toBeInTheDocument();
    expect(localStorage.getItem('sanctuary_voice_captions_hidden_v1')).toBe('1');

    await act(async () => {
      fireEvent.click(screen.getByRole('radio', { name: /^Text$/ }));
    });
    expect(screen.queryByText(/^Audio only$/)).not.toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem('sanctuary_voice_speech_config_v1') || '{}').enabled).toBe(false);
  });

  it('on Auto-Detect, says it is detecting and warns that Cebuano must be picked', async () => {
    await act(async () => {
      render(<App />);
    });
    expect(screen.getByText(/Detecting the language/i)).toBeInTheDocument();
    expect(screen.getByText(/Speaking a local dialect\? Pick it/i)).toBeInTheDocument();
  });

  it('keeps Save / Share disabled until there is something to save', async () => {
    await act(async () => {
      render(<App />);
    });
    expect(screen.getByTitle(/Nothing to save yet/i)).toBeDisabled();
  });

  it('Distance Boost defaults to Auto, cycles presets, and the ≡ slider sets a custom value', async () => {
    await act(async () => {
      render(<App />);
    });
    const boostBtn = screen.getByTitle(/Distance Boost: tap to cycle/i);
    expect(boostBtn).toHaveTextContent(/Auto Boost/);
    await act(async () => {
      fireEvent.click(boostBtn);
    });
    expect(boostBtn).toHaveTextContent(/\+2dB/);
    expect(boostBtn).toHaveTextContent(/Front Row/);
    expect(JSON.parse(localStorage.getItem('sanctuary_voice_boost_v1')!)).toEqual({ preset: 'normal', gainDb: 2 });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Open menu/i }));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Audio & Display Options/i }));
    });
    await act(async () => {
      fireEvent.change(screen.getByLabelText('Distance Boost'), { target: { value: '17' } });
    });
    expect(boostBtn).toHaveTextContent(/\+17dB/);
    expect(boostBtn).toHaveTextContent(/Custom/);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Auto' }));
    });
    expect(boostBtn).toHaveTextContent(/Auto Boost/);
    expect(JSON.parse(localStorage.getItem('sanctuary_voice_boost_v1')!)).toEqual({ preset: 'auto', gainDb: 17 });
  });

  it('moves the secondary controls into the ≡ menu', async () => {
    await act(async () => {
      render(<App />);
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Open menu/i }));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Audio & Display Options/i }));
    });
    expect(screen.getByText(/Distance Boost/i)).toBeInTheDocument();
    expect(screen.getByText(/Look up a verse/i)).toBeInTheDocument();
  });

  it('gives a detected verse a link that opens BibleGateway in the browser', () => {
    render(
      <ScriptureVerseBlock
        verse={{ reference: 'John 3:16', translation: 'WEB', text: 'For God so loved the world…' }}
        browserUrl="https://www.biblegateway.com/passage/?search=John+3%3A16&version=NIV"
      />
    );
    const link = screen.getByRole('link', { name: /Read in browser/i });
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', expect.stringContaining('noopener'));
    expect(link.getAttribute('href')).toContain('biblegateway.com');
  });
});
