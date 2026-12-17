import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act, within } from '@testing-library/react';
import { initialTalkLangs, lineForLanguage, speakerOfLine, loadAppMode, STORAGE_KEY_APP_MODE } from '../utils/talkMode';
import { TalkModeView } from '../components/TalkModeView';
import { EarphoneSpeechEngine } from '../services/earphoneSpeechEngine';
import { SUPPORTED_LANGUAGES } from '../constants/languages';
import type { TranslationSegment } from '../types/translator';
import App from '../App';

const supported = (c: string) => ['en', 'ceb', 'es', 'ko', 'tl'].includes(c);

const seg = (p: Partial<TranslationSegment>): TranslationSegment => ({
  id: Math.random().toString(36),
  timestamp: 0,
  speakerId: 'speaker_1',
  speakerLabel: 'Speaker 1',
  sourceLanguageCode: 'en',
  sourceLanguageName: 'English',
  originalText: 'Hello, how are you?',
  translatedText: 'Kumusta ka?',
  targetLanguageCode: 'ceb',
  isFilteredOut: false,
  latencyMs: 0,
  ...p,
});

describe('talk mode helpers', () => {
  beforeEach(() => localStorage.clear());

  it('starts from concrete, different languages (never Auto, never the same twice)', () => {
    expect(initialTalkLangs(null, { source: 'auto', target: 'ceb' }, supported, 'en')).toEqual({ a: 'en', b: 'ceb' });
    expect(initialTalkLangs(null, { source: 'en', target: 'en' }, supported)).toEqual({ a: 'en', b: 'ceb' });
    expect(initialTalkLangs({ a: 'ko', b: 'es' }, { source: 'en', target: 'ceb' }, supported)).toEqual({ a: 'ko', b: 'es' });
    expect(initialTalkLangs({ a: 'xx', b: 'es' }, { source: 'tl', target: 'en' }, supported)).toEqual({ a: 'tl', b: 'en' });
  });

  it('shows each person the conversation in their own language', () => {
    const s = seg({});
    expect(lineForLanguage(s, 'ceb')).toBe('Kumusta ka?');
    expect(lineForLanguage(s, 'en')).toBe('Hello, how are you?');
    expect(speakerOfLine(s, { a: 'en', b: 'ceb' })).toBe(1);
    expect(speakerOfLine(seg({ sourceLanguageCode: 'ceb', targetLanguageCode: 'en' }), { a: 'en', b: 'ceb' })).toBe(2);
  });

  it('has no mode until the user chooses one', () => {
    expect(loadAppMode()).toBeNull();
    localStorage.setItem(STORAGE_KEY_APP_MODE, 'talk');
    expect(loadAppMode()).toBe('talk');
  });
});

describe('TalkModeView', () => {
  it('gives each person a language and a Talk button; the top half is upside down', () => {
    const onTalk = vi.fn();
    render(
      <TalkModeView
        pair={{ a: 'en', b: 'ceb' }}
        languages={SUPPORTED_LANGUAGES}
        onChangeLang={vi.fn()}
        activeTurn={1}
        isListening={false}
        isPhoneSpeaking={false}
        handsFree={false}
        segments={[seg({})]}
        onTalk={onTalk}
      />
    );
    const me = screen.getByRole('region', { name: /Person 1/ });
    const them = screen.getByRole('region', { name: /Person 2/ });
    expect(them.className).toContain('rotate-180');
    expect(me.className).not.toContain('rotate-180');
    expect(within(me).getByText('Hello, how are you?')).toBeInTheDocument();
    expect(within(them).getByText('Kumusta ka?')).toBeInTheDocument();
    fireEvent.click(within(them).getByRole('button', { name: /Talk \(person 2\)/ }));
    expect(onTalk).toHaveBeenCalledWith(2);
  });

  it('shows Stop on the active person and says when the phone is speaking', () => {
    render(
      <TalkModeView
        pair={{ a: 'en', b: 'ceb' }}
        languages={SUPPORTED_LANGUAGES}
        onChangeLang={vi.fn()}
        activeTurn={2}
        isListening
        isPhoneSpeaking
        handsFree={false}
        segments={[]}
        onTalk={vi.fn()}
      />
    );
    expect(within(screen.getByRole('region', { name: /Person 2/ })).getByRole('button', { name: /Stop/ })).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: /Person 1/ })).getByRole('button', { name: /Talk/ })).toBeInTheDocument();
    expect(screen.getAllByText(/Speaking the translation/).length).toBe(2);
  });
});

describe('speech engine playback listener (used to mute the mic in Talk mode)', () => {
  it('reports start and stop', () => {
    // jsdom has no real audio playback.
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(() => Promise.resolve());
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
    globalThis.fetch = vi.fn(async () => new Response(null, { status: 500 })) as unknown as typeof fetch;
    const engine = new EarphoneSpeechEngine({
      enabled: true,
      speechRate: 1,
      pitch: 1,
      volume: 1,
      selectedVoiceURI: '',
      earphoneOnlyGuard: false,
    });
    const listener = vi.fn();
    engine.setPlaybackListener(listener);
    engine.speakTranslation('Hello', 'en');
    expect(listener).toHaveBeenCalledWith(true);
    engine.stopAll();
    expect(listener).toHaveBeenLastCalledWith(false);
  });
});

describe('first launch and switching modes', () => {
  beforeEach(() => localStorage.clear());

  it('asks what you want to do, and Talk opens the split screen', async () => {
    await act(async () => {
      render(<App />);
    });
    expect(screen.getByText('What do you want to do?')).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(screen.getByText('Talk with someone'));
    });
    expect(screen.queryByText('What do you want to do?')).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: /Person 1/ })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: /Person 2/ })).toBeInTheDocument();
    expect(localStorage.getItem(STORAGE_KEY_APP_MODE)).toBe('talk');
    expect(localStorage.getItem('sanctuary_voice_conversation_mode_v1')).toBe('1');

    // ≡ → Mode → Church brings the operator screen back.
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Open menu/i }));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('radio', { name: /Church/ }));
    });
    expect(screen.queryByRole('region', { name: /Person 1/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Start the service/ })).toBeInTheDocument();
    expect(screen.getAllByText('Pastor speaks').length).toBeGreaterThan(0);
  });

  it("I'm visiting a church: one simple screen in my language, no church tools", async () => {
    await act(async () => {
      render(<App />);
    });
    await act(async () => {
      fireEvent.click(screen.getByText("I'm visiting a church"));
    });
    expect(localStorage.getItem(STORAGE_KEY_APP_MODE)).toBe('visit');
    expect(screen.getByTestId('visit-mode')).toBeInTheDocument();
    expect(screen.getByText('Does the church have a translation QR code?')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Start translating/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Bigger text' })).toBeInTheDocument();
    // None of the operator's tools.
    expect(screen.queryByRole('button', { name: /Start the service/ })).not.toBeInTheDocument();
    expect(screen.queryByText('Save / Share')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Volume/ }));
    fireEvent.click(screen.getByRole('radio', { name: 'Slower' }));
    expect(JSON.parse(localStorage.getItem('sanctuary_voice_speech_config_v1') || '{}').speechRate).toBe(0.85);
  });
});
