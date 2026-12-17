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

  it('remembers my choices, big text and dim by default', () => {
    expect(loadListenerSettings('ko')).toMatchObject({ lang: 'ko', mode: 'both', dim: true, bright: false, textLevel: 3, setupDone: false });
    const mine = { lang: 'es', mode: 'audio' as const, textLevel: 5, dim: false, bright: true, volume: 0.5, slowVoice: true, setupDone: true };
    saveListenerSettings(mine);
    expect(loadListenerSettings('ko')).toEqual(mine);
    // A save from before the redesign keeps its size and skips the first-time steps.
    localStorage.setItem(STORAGE_KEY_LISTENER, '{"lang":"es","mode":"text","textSize":"xl","dim":true,"volume":1}');
    expect(loadListenerSettings('ko')).toMatchObject({ textLevel: 4, setupDone: true, slowVoice: false });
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
    // jsdom has no audio playback.
    HTMLMediaElement.prototype.play = vi.fn(() => Promise.resolve());
    HTMLMediaElement.prototype.pause = vi.fn();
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
    // First visit: one question per screen, in the visitor's language (Spanish here).
    expect(screen.getByText('¿Qué idioma habla?')).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: /Español/ })[0]);
    expect(screen.getByText('¿Cómo lo quiere?')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: /Leer/ }));
    expect(screen.getByText('¿Se lee fácilmente?')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Más grande/ }));
    // Bright screen: dark text on a light background, applied right away and remembered.
    fireEvent.click(screen.getByRole('radio', { name: /Pantalla clara/ }));
    expect(document.querySelector('.sv-bright')).not.toBeNull();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Sí, así está bien/ }));
    });
    await waitFor(() => expect(screen.getByText('ES:Maayong buntag')).toBeInTheDocument());
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(/🙏/));
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY_LISTENER)!);
    expect(saved).toMatchObject({ lang: 'es', mode: 'text', textLevel: 4, setupDone: true, bright: true });
    // Four big buttons are always at the bottom.
    expect(screen.getByRole('button', { name: 'Letra más grande' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Ayuda/ })).toBeInTheDocument();
    expect(screen.getByTestId('listener-status')).toHaveTextContent('Conectado');
  });

  it('next visit is one tap: Welcome back + Start', async () => {
    saveListenerSettings({ lang: 'es', mode: 'text', textLevel: 3, dim: true, bright: false, volume: 1, slowVoice: false, setupDone: true });
    const translator = new ListenerTranslator(async (text) => `ES:${text}`);
    await act(async () => {
      render(<ListenerCaptionView sessionId="svc_1" translator={translator} />);
    });
    expect(screen.getByText('¡Bienvenido de nuevo!')).toBeInTheDocument();
    expect(screen.getByText('Español')).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Comenzar/ }));
    });
    await waitFor(() => expect(screen.getByText('ES:Maayong buntag')).toBeInTheDocument());
  });

  it('Help: bigger text, change language, and a card to show an usher', async () => {
    saveListenerSettings({ lang: 'es', mode: 'text', textLevel: 2, dim: true, bright: false, volume: 1, slowVoice: false, setupDone: true });
    await act(async () => {
      render(<ListenerCaptionView sessionId="svc_1" churchName="Bethel" translator={new ListenerTranslator(async (x) => x)} />);
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Comenzar/ }));
    });
    fireEvent.click(screen.getByRole('button', { name: /Ayuda/ }));
    fireEvent.click(screen.getByRole('button', { name: /Las letras son muy pequeñas/ }));
    expect(loadListenerSettings(null).textLevel).toBe(4);

    fireEvent.click(screen.getByRole('button', { name: /Ayuda/ }));
    fireEvent.click(screen.getByRole('button', { name: /Mostrar a un ujier/ }));
    expect(screen.getByText('Please help me with the translation')).toBeInTheDocument();
    expect(screen.getByText(/Spanish/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }));

    fireEvent.click(screen.getByRole('button', { name: /Ayuda/ }));
    fireEvent.click(screen.getByRole('button', { name: /Cambiar mi idioma/ }));
    expect(screen.getByText('¿Qué idioma habla?')).toBeInTheDocument();
  });

  it('Volume sheet: louder / quieter and a slower voice are remembered', async () => {
    saveListenerSettings({ lang: 'es', mode: 'text', textLevel: 3, dim: true, bright: false, volume: 0.6, slowVoice: false, setupDone: true });
    await act(async () => {
      render(<ListenerCaptionView sessionId="svc_1" translator={new ListenerTranslator(async (x) => x)} />);
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Comenzar/ }));
    });
    fireEvent.click(screen.getByRole('button', { name: /Volumen/ }));
    fireEvent.click(screen.getByRole('radio', { name: /Escuchar y leer/ }));
    fireEvent.click(screen.getByRole('button', { name: /Más fuerte/ }));
    fireEvent.click(screen.getByRole('radio', { name: 'Más lenta' }));
    expect(loadListenerSettings(null)).toMatchObject({ mode: 'both', volume: 0.8, slowVoice: true });
  });
});
