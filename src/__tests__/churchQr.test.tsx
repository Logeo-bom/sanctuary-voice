import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import {
  buildChurchQrUrl,
  createChurchChannelId,
  loadChurchChannel,
  readChurchNameParam,
  saveChurchChannel,
  STORAGE_KEY_CHURCH_CHANNEL,
} from '../utils/churchChannel';
import handler, { SERVICE_WINDOW_MS, memoryStore } from '../../api/caption-relay';
import App from '../App';

describe('church channel', () => {
  beforeEach(() => localStorage.clear());

  it('makes a stable, relay-safe id and remembers it', () => {
    const id = createChurchChannelId();
    expect(id).toMatch(/^church_[a-z0-9]{14}$/);
    saveChurchChannel({ id, name: 'Grace Church' });
    expect(loadChurchChannel()).toEqual({ id, name: 'Grace Church' });
    localStorage.setItem(STORAGE_KEY_CHURCH_CHANNEL, '{"id":"../evil"}');
    expect(loadChurchChannel()).toBeNull();
  });

  it('builds a printed link with no language (each visitor picks theirs) and the church name', () => {
    const url = new URL(buildChurchQrUrl({ id: 'church_abcdefghij1234', name: 'Grace Church' }));
    expect(url.searchParams.get('listen')).toBe('church_abcdefghij1234');
    expect(url.searchParams.get('church')).toBe('Grace Church');
    expect(url.searchParams.has('lang')).toBe(false);
    expect(readChurchNameParam(url.search)).toBe('Grace Church');
    expect(readChurchNameParam('?church=%20%20')).toBeNull();
  });
});

describe('relay serves only the current service', () => {
  it('hides last week’s captions and cue from a permanent church code', async () => {
    const sessionId = `church_${Math.random().toString(36).slice(2, 16).padEnd(14, '0')}`;
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date('2026-12-13T09:00:00Z'));
      await memoryStore.append(sessionId, {
        id: 'old',
        speakerLabel: 'Pastor',
        originalText: 'x',
        translatedText: 'last week',
        sourceLanguageName: 'Cebuano',
        timestamp: Date.now(),
      });
      await memoryStore.setCue(sessionId, { kind: 'sermon', at: Date.now() });
      vi.setSystemTime(new Date(Date.now() + SERVICE_WINDOW_MS + 60_000));
      const res = { statusCode: 200, body: undefined as unknown, status(c: number) { this.statusCode = c; return this; }, json(b: unknown) { this.body = b; return this; }, end() { return this; }, setHeader() {} };
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await handler({ method: 'GET', query: { sessionId }, body: {} } as any, res as any);
      expect(res.body).toEqual({ segments: [], cue: null, lyrics: null, info: null, active: false });
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('Church QR in the app', () => {
  beforeEach(() => localStorage.clear());

  it('creating a church QR turns sharing on (cue buttons appear) and remembers it', async () => {
    await act(async () => {
      render(<App />);
    });
    expect(screen.queryByRole('group', { name: /Service cues/i })).not.toBeInTheDocument();
    await act(async () => {
      fireEvent.click(screen.getByText('Church / Event Operator'));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Open menu/i }));
    });
    await act(async () => {
      fireEvent.click(screen.getByText(/Church QR — same every week/));
    });
    fireEvent.change(screen.getByPlaceholderText(/Grace Community Church/), { target: { value: 'Bethel Church' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Create church QR/i }));
    });
    expect(screen.getByTestId('church-qr')).toBeInTheDocument();
    expect(loadChurchChannel()?.name).toBe('Bethel Church');
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    });
    expect(screen.getByRole('group', { name: /Service cues/i })).toBeInTheDocument();
  });
});
