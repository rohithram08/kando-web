import { describe, expect, it } from 'vitest';
import { localCurriculumFallback } from '../dictionary';

describe('offline dictionary', () => {
  it('uses literal search and the sentence reading', () => {
    expect(() => localCurriculumFallback('(', 'en')).not.toThrow();
    const result = localCurriculumFallback('私', 'en');
    expect(result.localOnly).toBe(true);
    expect(result.results[0].id).toBe('curriculum:n5v001');
    expect(result.results[0].examples[0].reading).toBe('わたしはがくせいです。');
  });

  it('distinguishes study spellings and machine translations from curated words', () => {
    expect(localCurriculumFallback('火よう日', 'en', {jlpt:'N5'}).results)
      .toContainEqual(expect.objectContaining({id:'kanji:n5k025',isCurated:false}));
    expect(localCurriculumFallback('火よう日', 'en', {jlpt:'N4'}).results).toHaveLength(0);
    expect(localCurriculumFallback('ラジカセ', 'ta').results).toContainEqual(expect.objectContaining({
      id:'curriculum:n5v680', translationStatus:'machine',isCurated:false,
    }));
  });

  it('filters before truncating the ranked results', () => {
    const result = localCurriculumFallback('to', 'en', { jlpt: 'N1', pos: 'verb' });
    expect(result.results.length).toBeGreaterThan(0);
    expect(result.results.every(entry => entry.level === 'N1' && /\bverb\b/i.test(entry.partOfSpeech))).toBe(true);
  });
});
