import { describe, it, expect } from 'vitest';
import { tokenizeMorae, analyzeMoraPronunciation } from '../moraDiff';

describe('tokenizeMorae', () => {
  it('combines small kana (ゃゅょ) with preceding consonant into a single mora', () => {
    expect(tokenizeMorae('しゃしん')).toEqual(['しゃ', 'し', 'ん']);
    expect(tokenizeMorae('きょうと')).toEqual(['きょ', 'う', 'と']);
    expect(tokenizeMorae('りゅうがく')).toEqual(['りゅ', 'う', 'が', 'く']);
  });

  it('keeps ー, っ, and ん as independent morae and normalizes katakana', () => {
    expect(tokenizeMorae('コーヒー')).toEqual(['こ', 'ー', 'ひ', 'ー']);
    expect(tokenizeMorae('きって')).toEqual(['き', 'っ', 'て']);
    expect(tokenizeMorae('にほん')).toEqual(['に', 'ほ', 'ん']);
    expect(tokenizeMorae('パンダ')).toEqual(['ぱ', 'ん', 'だ']);
  });
});

describe('analyzeMoraPronunciation', () => {
  it('detects おばあさん vs おばさん shortened long vowel and returns Tamil tip when nativeLanguage is Tamil', () => {
    const res = analyzeMoraPronunciation({
      targetJapanese: 'お祖母さん',
      targetReading: 'おばあさん',
      heardTranscript: 'おばさん',
      nativeLanguage: 'Tamil',
    });

    expect(res.estimateLabel).toBe('AI estimate');
    expect(res.score).toBe(80); // 4/5 morae matched
    expect(res.moraResults.find((m) => m.mora === 'あ')?.status).toBe('shortened');
    expect(res.errorTypes).toContain('long_vowel');
    expect(res.tips[0].language).toBe('ta');
  });

  it('detects missing sokuon っ and missing moraic ん', () => {
    const sokuonRes = analyzeMoraPronunciation({
      targetJapanese: '切手',
      targetReading: 'きって',
      heardTranscript: 'きて',
    });
    expect(sokuonRes.moraResults.find((m) => m.mora === 'っ')?.status).toBe('dropped');
    expect(sokuonRes.errorTypes).toContain('sokuon');

    const nRes = analyzeMoraPronunciation({
      targetJapanese: '本',
      targetReading: 'ほん',
      heardTranscript: 'ほ',
    });
    expect(nRes.moraResults.find((m) => m.mora === 'ん')?.status).toBe('dropped');
    expect(nRes.errorTypes).toContain('moraic_n');
  });

  it('treats exact kanji transcript match as targetReading without external tokenizer', () => {
    const res = analyzeMoraPronunciation({
      targetJapanese: 'お祖母さん',
      targetReading: 'おばあさん',
      heardTranscript: 'お祖母さん',
    });
    expect(res.score).toBe(100);
    expect(res.moraResults.every((m) => m.status === 'matched')).toBe(true);
  });

  it('detects つ/す confusion pair', () => {
    const res = analyzeMoraPronunciation({
      targetJapanese: '机',
      targetReading: 'つくえ',
      heardTranscript: 'すくえ',
      nativeLanguage: 'Tamil',
    });
    expect(res.moraResults[0].status).toBe('confused');
    expect(res.errorTypes).toContain('tsu');
    expect(res.tips[0].language).toBe('ta');
  });
});
