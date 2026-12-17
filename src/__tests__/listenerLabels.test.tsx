import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, act, waitFor, renderHook } from '@testing-library/react';
import {
  BUILT_IN_LISTENER_STRINGS,
  LISTENER_STRINGS_EN,
  formatString,
  keepsPlaceholders,
} from '../i18n/listenerStrings';
import { useListenerStrings } from '../i18n/useListenerStrings';
import { ListenerTranslator } from '../services/listenerTranslation';
import { ListenerCaptionView } from '../components/ListenerCaptionView';

describe('visitor page labels', () => {
  beforeEach(() => localStorage.clear());

  it('every built-in language has every label, with the same placeholders', () => {
    for (const [lang, strings] of Object.entries(BUILT_IN_LISTENER_STRINGS)) {
      for (const [key, en] of Object.entries(LISTENER_STRINGS_EN)) {
        const tr = strings[key as keyof typeof strings];
        expect(tr, `${lang}.${key}`).toBeTruthy();
        expect(keepsPlaceholders(en, tr), `${lang}.${key} placeholders`).toBe(true);
      }
    }
  });

  it('fills placeholders', () => {
    expect(formatString('Welcome to {church} 👋', { church: 'Bethel' })).toBe('Welcome to Bethel 👋');
    expect(formatString('{n} new', { n: 3 })).toBe('3 new');
  });

  it('uses hand-written labels for Cebuano without any network call', () => {
    const translate = vi.fn();
    const { result } = renderHook(() => useListenerStrings('ceb', new ListenerTranslator(translate)));
    expect(result.current.t('start')).toBe('Sugdi');
    expect(result.current.t('welcomeTo', { church: 'Bethel' })).toBe('Maayong pag-abot sa Bethel 👋');
    expect(translate).not.toHaveBeenCalled();
  });

  it('machine-translates other languages once, keeps placeholders, caches on the phone, and mirrors RTL', async () => {
    const translate = vi.fn(async (text: string) => (text.includes('{church}') ? 'مرحبا {church}' : `AR:${text}`));
    const { result } = renderHook(() => useListenerStrings('ar', new ListenerTranslator(translate)));
    expect(result.current.dir).toBe('rtl');
    expect(result.current.t('start')).toBe('Start'); // English until the translation arrives
    await waitFor(() => expect(result.current.t('start')).toBe('AR:Start'));
    expect(result.current.t('welcomeTo', { church: 'Bethel' })).toBe('مرحبا Bethel');
    expect(JSON.parse(localStorage.getItem('sanctuary_voice_ui_strings_v1_ar')!).start).toBe('AR:Start');

    // Next visit: straight from the phone, no network.
    const again = vi.fn();
    const { result: r2 } = renderHook(() => useListenerStrings('ar', new ListenerTranslator(again)));
    expect(r2.current.t('start')).toBe('AR:Start');
    expect(again).not.toHaveBeenCalled();
  });

  it('drops a machine translation that lost a placeholder (falls back to English for that label)', async () => {
    const translate = vi.fn(async (text: string) => (text.includes('{church}') ? 'Willkommen in der Kirche' : `DE:${text}`));
    const { result } = renderHook(() => useListenerStrings('de', new ListenerTranslator(translate)));
    await waitFor(() => expect(result.current.t('start')).toBe('DE:Start'));
    expect(result.current.t('welcomeTo', { church: 'Bethel' })).toBe('Welcome to Bethel 👋');
  });

  it('the Korean visitor page shows Korean buttons and the chosen language in its own name', async () => {
    globalThis.fetch = vi.fn(async () => new Response(JSON.stringify({ segments: [], cue: null, active: false }))) as unknown as typeof fetch;
    await act(async () => {
      render(<ListenerCaptionView sessionId="svc_1" defaultLangCode="ko" churchName="Bethel" translator={new ListenerTranslator(vi.fn())} />);
    });
    expect(screen.getByText('Bethel에 오신 것을 환영합니다 👋')).toBeInTheDocument();
    expect(screen.getByText('어떤 언어를 사용하시나요?')).toBeInTheDocument();
    // Languages are shown in their own name; Korean is the first big button.
    expect(screen.getAllByRole('button', { name: /한국어/ }).length).toBeGreaterThan(0);
    expect(screen.getByText('4단계 중 1단계')).toBeInTheDocument();
  });
});
