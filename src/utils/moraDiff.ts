import tipsLibrary from '../data/speech/koeLabTips.json';

export type MoraStatus = 'matched' | 'shortened' | 'dropped' | 'confused';

export type KoeErrorType =
  | 'long_vowel'
  | 'sokuon'
  | 'moraic_n'
  | 'voiced_voiceless'
  | 'fu'
  | 'tsu'
  | 'shi_chi'
  | 'za_row'
  | 'ra_row'
  | 'devoiced_vowel'
  | 'general';

export interface MoraDiffItem {
  mora: string;
  heard: string | null;
  status: MoraStatus;
  errorType?: KoeErrorType;
}

export interface KoeTipItem {
  errorType: KoeErrorType;
  language: string;
  title: string;
  tip: string;
}

export interface MoraAnalysisResult {
  score: number;
  estimateLabel: 'AI estimate';
  expectedMorae: string[];
  heardMorae: string[];
  moraResults: MoraDiffItem[];
  errorTypes: KoeErrorType[];
  tips: KoeTipItem[];
}

const SMALL_COMBINING_KANA = new Set([
  'ゃ', 'ゅ', 'ょ', 'ぁ', 'ぃ', 'ぅ', 'ぇ', 'ぉ', 'ゎ',
]);

const VOWEL_ROW_MAP: Record<string, string> = {
  あ: 'あ', か: 'あ', が: 'あ', さ: 'あ', ざ: 'あ', た: 'あ', だ: 'あ', な: 'あ', は: 'あ', ば: 'あ', ぱ: 'あ', ま: 'あ', や: 'あ', ら: 'あ', わ: 'あ', ぁ: 'あ', ゃ: 'あ',
  い: 'い', き: 'い', ぎ: 'い', し: 'い', じ: 'い', ち: 'い', ぢ: 'い', に: 'い', ひ: 'い', び: 'い', ぴ: 'い', み: 'い', り: 'い', ぃ: 'い',
  う: 'う', く: 'う', ぐ: 'う', す: 'う', ず: 'う', つ: 'う', づ: 'う', ぬ: 'う', ふ: 'う', ぶ: 'う', ぷ: 'う', む: 'う', ゆ: 'う', る: 'う', ぅ: 'う', ゅ: 'う',
  え: 'え', け: 'え', げ: 'え', せ: 'え', ぜ: 'え', て: 'え', で: 'え', ね: 'え', へ: 'え', べ: 'え', ぺ: 'え', め: 'え', れ: 'え', ぇ: 'え',
  お: 'お', こ: 'お', ご: 'お', そ: 'お', ぞ: 'お', と: 'お', ど: 'お', の: 'お', ほ: 'お', ぼ: 'お', ぽ: 'お', も: 'お', よ: 'お', ろ: 'お', を: 'お', ぉ: 'お', ょ: 'お',
};

const CONFUSION_GROUPS: Array<{ pairs: [string, string][]; errorType: KoeErrorType }> = [
  {
    errorType: 'tsu',
    pairs: [['つ', 'す'], ['つ', 'ちゅ'], ['つ', 'ず'], ['つ', 'と']],
  },
  {
    errorType: 'fu',
    pairs: [['ふ', 'ほ'], ['ふ', 'は'], ['ふ', 'ぱ'], ['ふ', 'ぷ'], ['ふ', 'ぶ'], ['ふ', 'う']],
  },
  {
    errorType: 'shi_chi',
    pairs: [['し', 'ち'], ['しゃ', 'ちゃ'], ['しゅ', 'ちゅ'], ['しょ', 'ちょ'], ['し', 'す']],
  },
  {
    errorType: 'za_row',
    pairs: [['ざ', 'じゃ'], ['ざ', 'さ'], ['ず', 'じゅ'], ['ず', 'じ'], ['ず', 'す'], ['ぜ', 'じぇ'], ['ぜ', 'せ'], ['ぞ', 'じょ'], ['ぞ', 'そ'], ['じ', 'ぢ']],
  },
  {
    errorType: 'ra_row',
    pairs: [['ら', 'だ'], ['ら', 'な'], ['り', 'でぃ'], ['り', 'に'], ['る', 'どぅ'], ['る', 'ぬ'], ['れ', 'で'], ['れ', 'ね'], ['ろ', 'ど'], ['ろ', 'の']],
  },
  {
    errorType: 'voiced_voiceless',
    pairs: [
      ['か', 'が'], ['き', 'ぎ'], ['く', 'ぐ'], ['け', 'げ'], ['こ', 'ご'],
      ['さ', 'ざ'], ['し', 'じ'], ['す', 'ず'], ['せ', 'ぜ'], ['そ', 'ぞ'],
      ['た', 'だ'], ['ち', 'ぢ'], ['つ', 'づ'], ['て', 'で'], ['と', 'ど'],
      ['は', 'ば'], ['ひ', 'び'], ['ふ', 'ぶ'], ['へ', 'べ'], ['ほ', 'ぼ'],
      ['ぱ', 'ば'], ['ぴ', 'び'], ['ぷ', 'ぶ'], ['ぺ', 'べ'], ['ぽ', 'ぼ'],
    ],
  },
];

export function normalizeToHiragana(text: string): string {
  return String(text || '')
    .replace(/[、。！？\s.,!?「」『』・〜~\-]/g, '')
    .replace(/[\u30a1-\u30f6]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60))
    .trim();
}

/**
 * Deterministic mora tokenizer handling small kana (ゃゅょぁぃぅぇぉ),
 * prolonged sound mark (ー), sokuon (っ), moraic nasal (ん), and katakana.
 */
export function tokenizeMorae(input: string): string[] {
  const norm = normalizeToHiragana(input);
  const morae: string[] = [];
  for (const ch of norm) {
    if (SMALL_COMBINING_KANA.has(ch) && morae.length > 0 && morae[morae.length - 1] !== 'っ' && morae[morae.length - 1] !== 'ん' && morae[morae.length - 1] !== 'ー') {
      morae[morae.length - 1] += ch;
    } else {
      morae.push(ch);
    }
  }
  return morae;
}

function getMoraVowel(mora: string): string | null {
  if (!mora || mora === 'っ' || mora === 'ん' || mora === 'ー') return null;
  const lastChar = mora[mora.length - 1];
  return VOWEL_ROW_MAP[lastChar] ?? null;
}

function isLongVowelMora(expectedMorae: string[], index: number): boolean {
  const cur = expectedMorae[index];
  if (cur === 'ー') return true;
  if (index === 0) return false;
  if (!['あ', 'い', 'う', 'え', 'お'].includes(cur)) return false;
  const prevVowel = getMoraVowel(expectedMorae[index - 1]);
  if (!prevVowel) return false;
  if (prevVowel === cur) return true;
  // Standard Japanese long-o / long-e orthography (おう -> oo, えい -> ee)
  if (prevVowel === 'お' && cur === 'う') return true;
  if (prevVowel === 'え' && cur === 'い') return true;
  return false;
}

function isMoraEquivalent(expectedMora: string, heardMora: string, prevExpected?: string): boolean {
  if (expectedMora === heardMora) return true;
  // Treat ー and matching vowel as equivalent
  if (expectedMora === 'ー' && prevExpected) {
    const pv = getMoraVowel(prevExpected);
    if (pv && (heardMora === pv || (pv === 'お' && heardMora === 'う') || (pv === 'え' && heardMora === 'い'))) {
      return true;
    }
  }
  if (heardMora === 'ー' && prevExpected) {
    const pv = getMoraVowel(prevExpected);
    if (pv && (expectedMora === pv || (pv === 'お' && expectedMora === 'う') || (pv === 'え' && expectedMora === 'い'))) {
      return true;
    }
  }
  return false;
}

function detectConfusionError(expectedMora: string, heardMora: string): KoeErrorType | null {
  for (const group of CONFUSION_GROUPS) {
    for (const [a, b] of group.pairs) {
      if ((expectedMora === a && heardMora === b) || (expectedMora === b && heardMora === a)) {
        return group.errorType;
      }
    }
  }
  return null;
}

function resolveTipLanguage(nativeLanguage?: string): 'ta' | 'en' {
  const norm = String(nativeLanguage || '').trim().toLowerCase();
  if (norm === 'ta' || norm.startsWith('tamil')) return 'ta';
  return 'en';
}

export function getCuratedTips(errorTypes: KoeErrorType[], nativeLanguage?: string): KoeTipItem[] {
  const lang = resolveTipLanguage(nativeLanguage);
  const tipsDict = (tipsLibrary as any).tips as Record<string, Record<string, { title: string; tip: string }>>;
  const unique = Array.from(new Set(errorTypes));
  if (unique.length === 0) {
    unique.push('general');
  }
  return unique.slice(0, 3).map((errType) => {
    const entry = tipsDict[errType] ?? tipsDict.general;
    const localized = entry[lang] ?? entry.en;
    return {
      errorType: errType,
      language: lang,
      title: localized.title,
      tip: localized.tip,
    };
  });
}

/**
 * Deterministic mora-level comparison between expected reading and heard transcript.
 * Converts kanji-matched transcript to targetReading first before tokenizing.
 */
export function analyzeMoraPronunciation(params: {
  targetJapanese: string;
  targetReading: string;
  heardTranscript: string;
  nativeLanguage?: string;
}): MoraAnalysisResult {
  const expectedMorae = tokenizeMorae(params.targetReading || params.targetJapanese);
  const rawHeard = String(params.heardTranscript || '').trim();
  const normTargetKanji = normalizeToHiragana(params.targetJapanese);
  const normHeardRaw = normalizeToHiragana(rawHeard);

  // If Whisper returned the exact target kanji form, treat it as matching targetReading
  const effectiveHeardText =
    normTargetKanji && normHeardRaw === normTargetKanji
      ? params.targetReading
      : normHeardRaw;

  const heardMorae = tokenizeMorae(effectiveHeardText);

  if (expectedMorae.length === 0) {
    return {
      score: 0,
      estimateLabel: 'AI estimate',
      expectedMorae: [],
      heardMorae,
      moraResults: [],
      errorTypes: [],
      tips: [],
    };
  }

  if (heardMorae.length === 0) {
    const moraResults: MoraDiffItem[] = expectedMorae.map((m, idx) => {
      if (isLongVowelMora(expectedMorae, idx)) {
        return { mora: m, heard: null, status: 'shortened', errorType: 'long_vowel' };
      }
      if (m === 'っ') return { mora: m, heard: null, status: 'dropped', errorType: 'sokuon' };
      if (m === 'ん') return { mora: m, heard: null, status: 'dropped', errorType: 'moraic_n' };
      return { mora: m, heard: null, status: 'dropped', errorType: 'general' };
    });
    return {
      score: 0,
      estimateLabel: 'AI estimate',
      expectedMorae,
      heardMorae: [],
      moraResults,
      errorTypes: ['general'],
      tips: getCuratedTips(['general'], params.nativeLanguage),
    };
  }

  // DP alignment over expectedMorae (m) x heardMorae (n)
  const m = expectedMorae.length;
  const n = heardMorae.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const match = isMoraEquivalent(expectedMorae[i - 1], heardMorae[j - 1], expectedMorae[i - 2]);
      const subCost = match ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j - 1] + subCost,
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
      );
    }
  }

  // Backtrack alignment
  const moraResults: MoraDiffItem[] = new Array(m);
  let i = m;
  let j = n;
  while (i > 0) {
    if (
      j > 0 &&
      dp[i][j] ===
        dp[i - 1][j - 1] +
          (isMoraEquivalent(expectedMorae[i - 1], heardMorae[j - 1], expectedMorae[i - 2]) ? 0 : 1)
    ) {
      const exp = expectedMorae[i - 1];
      const hrd = heardMorae[j - 1];
      if (isMoraEquivalent(exp, hrd, expectedMorae[i - 2])) {
        moraResults[i - 1] = { mora: exp, heard: hrd, status: 'matched' };
      } else {
        const conf = detectConfusionError(exp, hrd);
        moraResults[i - 1] = {
          mora: exp,
          heard: hrd,
          status: 'confused',
          errorType: conf ?? 'general',
        };
      }
      i--;
      j--;
    } else if (j > 0 && dp[i][j] === dp[i][j - 1] + 1) {
      // Extra inserted mora in heard — step j back
      j--;
    } else {
      // Omitted expected mora
      const exp = expectedMorae[i - 1];
      if (isLongVowelMora(expectedMorae, i - 1)) {
        moraResults[i - 1] = { mora: exp, heard: null, status: 'shortened', errorType: 'long_vowel' };
      } else if (exp === 'っ') {
        moraResults[i - 1] = { mora: exp, heard: null, status: 'dropped', errorType: 'sokuon' };
      } else if (exp === 'ん') {
        moraResults[i - 1] = { mora: exp, heard: null, status: 'dropped', errorType: 'moraic_n' };
      } else if ((exp === 'す' || exp === 'し') && i === m) {
        moraResults[i - 1] = { mora: exp, heard: null, status: 'dropped', errorType: 'devoiced_vowel' };
      } else {
        moraResults[i - 1] = { mora: exp, heard: null, status: 'dropped', errorType: 'general' };
      }
      i--;
    }
  }

  let points = 0;
  const errorTypes: KoeErrorType[] = [];
  for (const item of moraResults) {
    if (item.status === 'matched') {
      points += 1;
    } else if (item.status === 'confused') {
      points += 0.35;
      if (item.errorType) errorTypes.push(item.errorType);
    } else {
      if (item.errorType) errorTypes.push(item.errorType);
    }
  }

  const score = Math.max(0, Math.min(100, Math.round((points / expectedMorae.length) * 100)));
  const uniqueErrors = Array.from(new Set(errorTypes));
  const tips = score < 100 ? getCuratedTips(uniqueErrors, params.nativeLanguage) : [];

  return {
    score,
    estimateLabel: 'AI estimate',
    expectedMorae,
    heardMorae,
    moraResults,
    errorTypes: uniqueErrors,
    tips,
  };
}
