import { beforeEach, describe, expect, it } from 'vitest';
import {
  saveSessionSnapshot,
  loadRecoverableSessionSnapshot,
  clearSessionSnapshot,
  type SessionRecoveryValidators,
} from '../sessionRecovery';

const STORAGE_KEY = 'sanctuary_voice_session_snapshot_v1';

const acceptAll: SessionRecoveryValidators = {
  isSupportedSourceLanguage: () => true,
  isSupportedTargetLanguage: () => true,
};

const baseSnapshot = {
  wasListening: true,
  speaker1SourceLang: 'ceb',
  targetLangCode: 'en',
  voiceViewMode: 'all',
  displayStyle: 'cards' as const,
};

describe('sessionRecovery', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('round-trips a recent, listening snapshot', () => {
    saveSessionSnapshot(baseSnapshot);
    const loaded = loadRecoverableSessionSnapshot();
    expect(loaded).toMatchObject(baseSnapshot);
    expect(typeof loaded?.savedAt).toBe('number');
  });

  it('does not offer recovery when the session was not listening', () => {
    saveSessionSnapshot({ ...baseSnapshot, wasListening: false });
    expect(loadRecoverableSessionSnapshot()).toBeNull();
  });

  it('ignores a stale snapshot older than the recovery window', () => {
    saveSessionSnapshot(baseSnapshot);
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY)!);
    raw.savedAt = Date.now() - 31 * 60 * 1000; // 31 min ago
    localStorage.setItem(STORAGE_KEY, JSON.stringify(raw));
    expect(loadRecoverableSessionSnapshot()).toBeNull();
  });

  it('drops and clears a snapshot whose source language is no longer supported', () => {
    // e.g. a snapshot saved on 'hil' (Hiligaynon) before that dialect was removed.
    saveSessionSnapshot({ ...baseSnapshot, speaker1SourceLang: 'hil' });
    const validators: SessionRecoveryValidators = {
      isSupportedSourceLanguage: (c) => c !== 'hil',
      isSupportedTargetLanguage: () => true,
    };
    expect(loadRecoverableSessionSnapshot(validators)).toBeNull();
    // The useless snapshot should be purged so it can't linger across loads.
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('drops a snapshot whose target language is no longer supported', () => {
    saveSessionSnapshot({ ...baseSnapshot, targetLangCode: 'xx' });
    const validators: SessionRecoveryValidators = {
      isSupportedSourceLanguage: () => true,
      isSupportedTargetLanguage: (c) => c !== 'xx',
    };
    expect(loadRecoverableSessionSnapshot(validators)).toBeNull();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('keeps a snapshot whose languages still pass validation', () => {
    saveSessionSnapshot(baseSnapshot);
    expect(loadRecoverableSessionSnapshot(acceptAll)).toMatchObject(baseSnapshot);
  });

  it('returns null and does not throw on a corrupt snapshot', () => {
    localStorage.setItem(STORAGE_KEY, '{ not valid json');
    expect(loadRecoverableSessionSnapshot(acceptAll)).toBeNull();
  });

  it('clearSessionSnapshot removes a saved snapshot', () => {
    saveSessionSnapshot(baseSnapshot);
    clearSessionSnapshot();
    expect(loadRecoverableSessionSnapshot()).toBeNull();
  });
});
