import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react';
import { ListenerTranslator, isCueVisible, needsListenerTranslation, MOMENT_CUE_MS } from '../services/listenerTranslation';
import { isNearBottom, loadListenerSettings, saveListenerSettings, STORAGE_KEY_LISTENER } from '../utils/listenerSettings';
import { ListenerCaptionView } from '../components/ListenerCaptionView';
import { OperatorCueBar } from '../components/OperatorCueBar';
import type { RelaySegment } from '../services/captionRelayClient';

const seg = (p: Partial<RelaySegment>): RelaySegment => ({
  id: p.id ?? 's1',
  speakerLabel: 'Pastor',
  originalText: 'Maayong buntag',
  translatedText: 'Good morning',
  sourceLanguageName: 'Cebuano',
  sourceLanguageCode: 'ceb',
  targetLanguageCode: 'en',
  timestamp: 1,
  ...p,
});

describe('ListenerTranslator', () => {
  it('uses the operator caption as-is when it is already in my language', async () => {
    const translate = vi.fn();
    const t = new ListenerTranslator(translate);
    expect(await t.textFor(seg({}), 'en-US', undefined)).toEqual({ text: 'Good morning', translated: false });
    expect(translate).not.toHaveBeenCalled();
    expect(needsListenerTranslation(seg({}), 'es')).toBe(true);
  });

  it('translates the pastor’s own words into my language, once per line', async () => {
    const translate = vi.fn(async () => 'Buenos días');
    const t = new ListenerTranslator(translate);
    expect((await t.textFor(seg({}), 'es')).text).toBe('Buenos días');
    expect((await t.textFor(seg({}), 'es')).text).toBe('Buenos días');
    expect(translate).toHaveBeenCalledTimes(1);
    expect(translate).toHaveBeenCalledWith('Maayong buntag', 'ceb', 'es', undefined);
  });

  it('falls back to the operator caption if translation fails', async () => {
    const t = new ListenerTranslator(async () => {
      throw new Error('down');
    });
    expect(await t.textFor(seg({}), 'es')).toEqual({ text: 'Good morning', translated: false });
  });

  it('translates fixed phrases except for English', async () => {
    const translate = vi.fn(async () => 'Oración');
    const t = new ListenerTranslator(translate);
    expect(await t.phrase('Prayer', 'en')).toBe('Prayer');
    expect(await t.phrase('Prayer', 'es')).toBe('Oración');
  });
});

describe('cues and listener settings', () => {
  beforeEach(() => localStorage.clear());

  it('Stand / Sit fade after a minute; section cues stay', () => {
    expect(isCueVisible({ kind: 'stand', at: 0 }, MOMENT_CUE_MS - 1)).toBe(true);
    expect(isCueVisible({ kind: 'stand', at: 0 }, MOMENT_CUE_MS + 1)).toBe(false);
    expect(isCueVisible({ kind: 'sermon', at: 0 }, 10 * MOMENT_CUE_MS)).toBe(true);
    expect(isCueVisible(null, 0)).toBe(false);
  });

  it('remembers my choices, dim by default', () => {
    expect(loadListenerSettings('ko')).toMatchObject({ lang: 'ko', mode: 'both', dim: true });
    saveListenerSettings({ lang: 'es', mode: 'audio', textSize: 'xl', dim: false, volume: 0.5 });
    expect(loadListenerSettings('ko')).toEqual({ lang: 'es', mode: 'audio', textSize: 'xl', dim: false, volume: 0.5 });
    localStorage.setItem(STORAGE_KEY_LISTENER, '{"mode":"loud","volume":9}');
    expect(loadListenerSettings('ko')).toMatchObject({ lang: 'ko', mode: 'both', volume: 1 });
  });

  it('knows when the reader is at the live edge', () => {
    expect(isNearBottom({ scrollTop: 920, scrollHeight: 1000, clientHeight: 0 })).toBe(true);
    expect(isNearBottom({ scrollTop: 100, scrollHeight: 1000, clientHeight: 300 })).toBe(false);
  });

  it('operator cue bar toggles a cue on and off', () => {
    const onSelect = vi.fn();
    const { rerender } = render(<OperatorCueBar active={null} onSelect={onSelect} />);
    fireEvent.click(screen.getByRole('button', { name: /Prayer/ }));
    expect(onSelect).toHaveBeenLastCalledWith('prayer');
    rerender(<OperatorCueBar active="prayer" onSelect={onSelect} />);
    fireEvent.click(screen.getByRole('button', { name: /Prayer/ }));
    expect(onSelect).toHaveBeenLastCalledWith(null);
  });
});

describe('ListenerCaptionView (the QR page)', () => {
  beforeEach(() => {
    localStorage.clear();
    globalThis.fetch = vi.fn(async (url: string) => {
      if (String(url).includes('/api/caption-relay')) {
        return new Response(
          JSON.stringify({
            segments: [seg({ id: 'a', timestamp: 5 })],
            cue: { kind: 'prayer', at: Date.now() },
            active: true,
          })
        );
      }
      return new Response('{}');
    }) as unknown as typeof fetch;
  });

  it('asks for my language and Text/Audio/Both first, then shows the cue and the translation in my language', async () => {
    const translator = new ListenerTranslator(async (text, _sl, tl) => (tl === 'es' ? `ES:${text}` : text));
    await act(async () => {
      render(<ListenerCaptionView sessionId="svc_1" defaultLangCode="es" translator={translator} />);
    });
    // The page itself speaks the visitor's language (Spanish here).
    expect(screen.getByText('Bienvenido 👋')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Probar voz/i })).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Comenzar/i }));
    });
    await waitFor(() => expect(screen.getByText('ES:Maayong buntag')).toBeInTheDocument());
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(/🙏/));
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY_LISTENER)!).lang).toBe('es');
  });
});
