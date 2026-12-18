import { afterEach, describe, expect, it, vi } from 'vitest';
import type { VercelRequest, VercelResponse } from '@vercel/node';

const native = vi.hoisted(() => ({ value: false }));
vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => native.value },
}));

import { apiUrl, DEFAULT_NATIVE_API_ORIGIN } from '../config/apiBase';
import {
  buildBroadcastOverlayUrl,
  buildListenerShareUrl,
  buildTvCaptionUrl,
} from '../services/captionRelayClient';
import chirpTranscribe from '../../api/chirp-transcribe';
import deepgramTranscribe from '../../api/deepgram-transcribe';

afterEach(() => {
  native.value = false;
  vi.unstubAllEnvs();
});

describe('API base URL', () => {
  it('keeps relative /api URLs on the website', () => {
    expect(apiUrl('/api/translate')).toBe('/api/translate');
  });

  it('calls the deployed web app from the Android app', () => {
    native.value = true;
    expect(DEFAULT_NATIVE_API_ORIGIN).toBe('https://sanctuary-voice.vercel.app');
    expect(apiUrl('/api/translate')).toBe('https://sanctuary-voice.vercel.app/api/translate');
  });

  it('honours a VITE_API_ORIGIN override (trailing slash trimmed)', () => {
    native.value = true;
    vi.stubEnv('VITE_API_ORIGIN', 'https://sanctuaryvoice.example/');
    expect(apiUrl('/api/translate')).toBe('https://sanctuaryvoice.example/api/translate');
  });
});

describe('share links for listeners and OBS', () => {
  it('use the current page on the website', () => {
    const url = new URL(buildListenerShareUrl('svc_1', 'es'));
    expect(url.origin).toBe(window.location.origin);
    expect(url.searchParams.get('listen')).toBe('svc_1');
  });

  it('build a distinct ?tv= link for the church TV display', () => {
    const url = new URL(buildTvCaptionUrl('svc_1', 'es'));
    expect(url.searchParams.get('tv')).toBe('svc_1');
    expect(url.searchParams.get('lang')).toBe('es');
    // Must not collide with the phone (?listen=) or OBS (?obs=) channels.
    expect(url.searchParams.get('listen')).toBeNull();
    expect(url.searchParams.get('obs')).toBeNull();
  });

  it('point at the public website from the Android app, never https://localhost', () => {
    native.value = true;
    expect(buildListenerShareUrl('svc_1', 'es')).toBe('https://sanctuary-voice.vercel.app/?listen=svc_1&lang=es');
    expect(buildBroadcastOverlayUrl('svc_1', 'es')).toBe('https://sanctuary-voice.vercel.app/?obs=svc_1&lang=es');
    expect(buildTvCaptionUrl('svc_1', 'es')).toBe('https://sanctuary-voice.vercel.app/?tv=svc_1&lang=es');
  });
});

describe('server accepts cross-origin calls from the Android app', () => {
  function mockRes() {
    const headers: Record<string, string> = {};
    const res = {
      setHeader: vi.fn((name: string, value: string) => {
        headers[name.toLowerCase()] = value;
      }),
      status: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis(),
      end: vi.fn().mockReturnThis(),
    };
    return { res, headers };
  }

  it('Chirp answers the CORS preflight from the Android app (and only our own origins)', async () => {
    const { res, headers } = mockRes();
    await chirpTranscribe(
      { method: 'OPTIONS', headers: { origin: 'https://localhost' } } as unknown as VercelRequest,
      res as unknown as VercelResponse
    );
    expect(res.status).toHaveBeenCalledWith(200);
    expect(headers['access-control-allow-origin']).toBe('https://localhost');
    expect(headers['access-control-allow-headers']).toMatch(/authorization/i);
  });

  it('Deepgram backup allows every header the app sends', async () => {
    const { res, headers } = mockRes();
    await deepgramTranscribe({ method: 'OPTIONS', headers: {} } as unknown as VercelRequest, res as unknown as VercelResponse);
    const allowed = headers['access-control-allow-headers'].toLowerCase();
    for (const h of ['content-type', 'x-source-lang', 'x-target-lang', 'x-custom-glossary', 'x-translation-context', 'x-deepgram-key']) {
      expect(allowed).toContain(h);
    }
  });
});
