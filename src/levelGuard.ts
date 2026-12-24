import { bank } from './levelBank.js'

const kanji = new Map<string, number>()
const words = new Map<string, number>()
for (const [level, characters, terms] of bank) {
  for (const c of characters) if (!kanji.has(c)) kanji.set(c, level)
  for (const term of terms) if (!words.has(term)) words.set(term, level)
}
// Beginner particles, polite endings and common inflected stems from the
// introductory lessons. Do not substitute arbitrary kana for unknown words.
const basics = new Set('は が を に へ で の と も や か ね よ から まで た て だ です ます まし ませ でし ん ない ください い し する あり いる 食べ 見 来 行き 飲み 読み 書き べんきょう えいが ともだち すし いしゃ こんにちは おはよう ござい ありがとう ございます いち に さん おやすみ なさい'.split(' '))
// Explicit, sentence-level starter expressions. Separate kana homographs from
// dictionary entries (for example, the polite ending ます and the noun ます).
const starter = new Set([
  'わたしは学生です。','わたしはがくせいです。','これは本です。','えいがを見ます。','すしを食べます。',
  'ともだちが来ます。','こんにちは。','こんにちは！','ありがとうございます。','おはようございます。',
  'おやすみなさい。','いち、に、さん。','コンビニでのおかいもの','こんにちは！はじめまして。たなかです。',
  'はじめまして。山田です。よろしくおねがいします。','こちらこそ、よろしくおねがいします。',
])
const japanese = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー]/u
const tokenizer = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('ja', { granularity: 'word' }) : null
const rank = (level: string) => /^N[1-5]$/i.test(level) ? Number(level.slice(1)) : 5
export function withinLevel(text: string, level: string): boolean {
  const n = rank(level)
  for (const c of text) if (/\p{Script=Han}/u.test(c) && (kanji.get(c) ?? 0) < n) return false
  if (starter.has(text)) return true
  for (const fragment of text.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー]+/gu) ?? []) {
    if (words.has(fragment)) {
      if (words.get(fragment)! < n) return false
      continue
    }
    if (!tokenizer) return false
    for (const {segment} of tokenizer.segment(fragment)) {
      if (!japanese.test(segment)) continue
      const required = words.get(segment)
      if (!basics.has(segment) && (required === undefined || required < n)) return false
    }
  }
  return true
}

export function exampleWord(word: string, level: string) {
  return (words.get(word) ?? 0) >= rank(level) && withinLevel(word, level)
}

const reviewed = new Map([
  ['私は学生です。','わたしは学生です。'],
  ['コンビニでのお買い物','コンビニでのおかいもの'],
  ['こんにちは！はじめまして。田中です。','こんにちは！はじめまして。たなかです。'],
  ['こちらこそ、よろしくお願いします。','こちらこそ、よろしくおねがいします。'],
  ['映画を見ます。','えいがを見ます。'],
  ['寿司を食べます。','すしを食べます。'],
  ['友達が来ます。','ともだちが来ます。'],
])
export function safeExample(text: string | undefined, level: string, reading?: string) {
  if (!text) return ''
  if (withinLevel(text, level)) return text
  const replacement = reviewed.get(text)
  if (replacement && withinLevel(replacement, level)) return replacement
  // Only accept an authored reading when both its tokenization and its
  // non-kana source words are attested at this level.
  if (reading && tokenizer && withinLevel(reading,level)) {
    for (const {segment} of tokenizer.segment(text)) {
      if (/\p{Script=Han}/u.test(segment) && (words.get(segment) ?? 0) < rank(level)) return ''
    }
    return reading
  }
  return ''
}

// The listening scripts include spaces at phrase boundaries. Resolve only
// these inflected phrases to known vocabulary, never arbitrary substrings.
const listeningForms = new Map(Object.entries({
  おべんとうは: 'おべんとう', いりますか: '要る', かいますか: '買う', よんで: '読む',
  金よう日ですか: '金曜日', 月よう日です: '月曜日', 休んで: '休む', かいぎの: '会議',
  じゅんびは: '準備', できましたか: 'できる', ひつようです: '必要', しごとについて: '仕事',
  おきゃくさまと: '客', しごとでした: '仕事', くうきについて: '空気', おいしかったです: 'おいしい',
  行って: '行く', とおいですか: '遠い', あさごはんは: '朝ご飯', 食べますか: '食べる',
  がくせいですか: '学生', だいがくせいです: '大学生', はたらけますか: '働く', あさです: '朝',
  かりたいです: '借りる', ありますか: 'ある', 出ますか: '出る', あさの: '朝',
  うごきません: '動く', 買いましたか: '買う', 安く: '安い', なりますか: 'なる',
  聞きましょう: '聞く', つよく: '強い', とまります: '止まる', 早く: '早い', 帰って: '帰る',
  しつもんが: '質問', 買えますか: '買う', 書いて: '書く', おくれています: '遅れる', 行けますか: '行く',
}))

// Beginner time and price counters in context, distinct from dictionary
// senses of standalone 円 (circle) and 分 (part).
const counters = /^[一二三四五六七八九十百]+(?:円です|分です|時からです|時に|時ですね|週間で)$/u
export function listeningWithinLevel(text: string, level: string) {
  const n = rank(level)
  for (const c of text) if (/\p{Script=Han}/u.test(c) && (kanji.get(c) ?? 0) < n) return false
  if (starter.has(text)) return true
  return text.split(/[ 、。！？]+/u).filter(Boolean).every(part => {
    const lemma = listeningForms.get(part)
    if (lemma) return (words.get(lemma) ?? 0) >= n
    return counters.test(part) || withinLevel(part,level)
  })
}
