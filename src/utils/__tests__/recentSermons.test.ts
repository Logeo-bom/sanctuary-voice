import { beforeEach, describe, expect, it } from 'vitest';
import { deleteRecentSermon, loadRecentSermons, saveRecentSermon } from '../recentSermons';

describe('recentSermons', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('saves, deduplicates, and caps at 10 recent sermons', () => {
    for (let i = 1; i <= 12; i++) {
      saveRecentSermon({
        sourceLang: 'pt',
        targetLang: 'en',
        lineCount: i,
        text: `Sermon ${i}`,
      });
    }
    const list = loadRecentSermons();
    expect(list).toHaveLength(10);
    expect(list[0].text).toBe('Sermon 12');

    // Re-saving Sermon 12 should not create a duplicate.
    saveRecentSermon({ sourceLang: 'pt', targetLang: 'en', lineCount: 12, text: 'Sermon 12' });
    expect(loadRecentSermons()).toHaveLength(10);
  });

  it('deletes a sermon by id', () => {
    const saved = saveRecentSermon({ sourceLang: 'en', targetLang: 'no', lineCount: 3, text: 'Hello world' });
    expect(saved).toHaveLength(1);
    const after = deleteRecentSermon(saved[0].id);
    expect(after).toHaveLength(0);
  });
});
