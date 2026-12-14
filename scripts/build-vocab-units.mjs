import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')

const SNAPSHOT_DATE = '2026-12-12'
const OUT_DIR = path.join(ROOT, 'public/data/vocab/v1')
const LEVELS = ['N5', 'N4', 'N3', 'N2', 'N1']

const THEMED_SPECS = [
  { order: 1, title: 'People & Pronouns', goal: 'Refer to people, roles, and relationships naturally.', estMinutes: 5, match: (w) => w.pos === 'pronoun', keywords: ['person', 'people', 'friend', 'student', 'teacher', 'family', 'human', 'child'] },
  { order: 2, title: 'Daily Actions I', goal: 'Master core everyday verbs for movement and action.', estMinutes: 6, match: (w) => w.pos.startsWith('verb') },
  { order: 3, title: 'Daily Actions II', goal: 'Expand your verb repertoire for work, study, and communication.', estMinutes: 6, match: (w) => w.pos.startsWith('verb') },
  { order: 4, title: 'Expressions & Phrases', goal: 'Use essential set phrases and conversational expressions.', estMinutes: 5, match: (w) => w.pos === 'expression', keywords: ['hello', 'thank', 'sorry', 'please', 'excuse', 'greeting'] },
  { order: 5, title: 'Describing Things', goal: 'Describe qualities, feelings, and states with adjectives.', estMinutes: 6, match: (w) => w.pos.includes('adjective') },
  { order: 6, title: 'Time & Degree Adverbs', goal: 'Add precision with adverbs of time, frequency, and degree.', estMinutes: 6, match: (w) => w.pos.includes('adverb') },
  { order: 7, title: 'Numbers & Quantities', goal: 'Count items, amounts, and proportions accurately.', estMinutes: 6, keywords: ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'hundred', 'thousand', 'number', 'amount', 'half', 'percent', 'total'] },
  { order: 8, title: 'Time, Days & Seasons', goal: 'Talk about schedules, dates, and periods of time.', estMinutes: 6, keywords: ['day', 'week', 'month', 'year', 'today', 'tomorrow', 'yesterday', 'morning', 'night', 'evening', 'hour', 'minute', 'time', 'future', 'past', 'century'] },
  { order: 9, title: 'Family & Society', goal: 'Discuss family, community, and social connections.', estMinutes: 6, keywords: ['mother', 'father', 'sister', 'brother', 'family', 'parent', 'child', 'friend', 'husband', 'wife', 'son', 'daughter', 'society', 'citizen', 'neighbor'] },
  { order: 10, title: 'Food & Dining', goal: 'Talk about meals, cooking, and ingredients.', estMinutes: 6, keywords: ['food', 'meal', 'rice', 'bread', 'meat', 'fish', 'fruit', 'vegetable', 'egg', 'breakfast', 'lunch', 'dinner', 'dish', 'cook', 'taste', 'salt'] },
  { order: 11, title: 'Drinks & Cafe', goal: 'Order beverages and describe flavors.', estMinutes: 5, keywords: ['water', 'tea', 'coffee', 'milk', 'juice', 'beer', 'sake', 'cup', 'glass', 'sugar', 'drink', 'sweet', 'bitter'] },
  { order: 12, title: 'Home & Living', goal: 'Describe rooms, furniture, and household items.', estMinutes: 6, keywords: ['house', 'home', 'room', 'door', 'window', 'table', 'chair', 'bed', 'kitchen', 'bath', 'toilet', 'garden', 'key', 'roof', 'wall', 'floor'] },
  { order: 13, title: 'Education & Research', goal: 'Navigate school, study, books, and academic terms.', estMinutes: 6, keywords: ['school', 'student', 'teacher', 'class', 'book', 'pen', 'pencil', 'notebook', 'desk', 'dictionary', 'test', 'homework', 'university', 'research', 'study', 'exam', 'lecture'] },
  { order: 14, title: 'Town & Architecture', goal: 'Find stations, buildings, facilities, and landmarks.', estMinutes: 6, keywords: ['station', 'bank', 'hospital', 'post', 'shop', 'store', 'restaurant', 'park', 'library', 'hotel', 'city', 'town', 'street', 'building', 'bridge'] },
  { order: 15, title: 'Travel & Transport', goal: 'Navigate transit, trips, routes, and vehicles.', estMinutes: 6, keywords: ['train', 'bus', 'car', 'bicycle', 'plane', 'subway', 'taxi', 'ticket', 'map', 'trip', 'airport', 'road', 'traffic', 'passenger', 'station'] },
  { order: 16, title: 'Space & Directions', goal: 'Express locations, directions, and spatial relationships.', estMinutes: 5, keywords: ['left', 'right', 'front', 'back', 'inside', 'outside', 'near', 'far', 'north', 'south', 'east', 'west', 'side', 'direction', 'center', 'corner'] },
  { order: 17, title: 'Weather & Environment', goal: 'Discuss climate, seasons, geography, and nature.', estMinutes: 6, keywords: ['rain', 'snow', 'wind', 'sun', 'sky', 'cloud', 'mountain', 'river', 'sea', 'tree', 'flower', 'spring', 'summer', 'autumn', 'winter', 'weather', 'earth', 'climate'] },
  { order: 18, title: 'Body & Health', goal: 'Describe health, symptoms, medicine, and the body.', estMinutes: 6, keywords: ['head', 'eye', 'ear', 'mouth', 'hand', 'foot', 'leg', 'arm', 'body', 'face', 'hair', 'medicine', 'illness', 'health', 'heart', 'pain', 'fever'] },
  { order: 19, title: 'Clothing & Style', goal: 'Talk about garments, accessories, and appearance.', estMinutes: 5, keywords: ['clothes', 'shirt', 'coat', 'hat', 'shoe', 'glasses', 'bag', 'umbrella', 'watch', 'skirt', 'pants', 'sweater', 'dress', 'pocket'] },
  { order: 20, title: 'Work & Economy', goal: 'Discuss careers, offices, business, and technology.', estMinutes: 6, keywords: ['work', 'job', 'company', 'office', 'doctor', 'police', 'worker', 'letter', 'phone', 'computer', 'email', 'economy', 'industry', 'salary', 'meeting', 'contract'] },
  { order: 21, title: 'Culture & Media', goal: 'Share interests in arts, music, news, and sports.', estMinutes: 6, keywords: ['music', 'movie', 'song', 'sport', 'game', 'picture', 'photo', 'camera', 'radio', 'television', 'hobby', 'guitar', 'art', 'novel', 'news', 'culture'] },
  { order: 22, title: 'Shopping & Finance', goal: 'Handle prices, money, budgets, and transactions.', estMinutes: 5, keywords: ['money', 'yen', 'price', 'wallet', 'coin', 'card', 'gift', 'box', 'paper', 'stamp', 'cost', 'tax', 'budget', 'trade'] },
  { order: 23, title: 'Living Things & Science', goal: 'Name animals, plants, and scientific concepts.', estMinutes: 5, keywords: ['dog', 'cat', 'bird', 'horse', 'cow', 'animal', 'fish', 'insect', 'plant', 'science', 'energy', 'matter'] },
  { order: 24, title: 'Core Vocabulary Review', goal: 'Consolidate high-frequency words for this level.', estMinutes: 6, keywords: [] },
]

const POS_NORMALIZATION_MAP = {
  'na-adj': 'na-adjective',
  'i-adj': 'i-adjective',
  'verb (u)': 'verb (godan)',
  'verb (ru)': 'verb (ichidan)',
}

function normalizePos(pos) {
  const raw = String(pos || 'noun').trim()
  return POS_NORMALIZATION_MAP[raw] || raw
}

export function generateVocabUnitsForLevel(level, sharedTranslations) {
  const lower = level.toLowerCase()
  const raw = JSON.parse(fs.readFileSync(path.join(ROOT, `content/vocabulary/${lower}.json`), 'utf8'))
  const { en, ta, hi } = sharedTranslations
  const isLegacyOpenJlpt = level === 'N1' || level === 'N2'

  const pool = raw
    .filter((item) => item && item.id && item.word && item.reading && en[item.id]?.meaning)
    .map((item) => ({
      id: item.id,
      word: item.word,
      reading: item.reading,
      romaji: item.romaji || '',
      pos: normalizePos(item.pos),
      level,
      levelAccuracy: 'approximate',
      meaning: en[item.id].meaning,
      translations: {
        ...(ta[item.id]?.meaning ? { ta: { meaning: ta[item.id].meaning, beta: true } } : {}),
        ...(hi[item.id]?.meaning ? { hi: { meaning: hi[item.id].meaning, beta: true } } : {}),
      },
      example: {
        jp: item.example?.jp || '',
        reading: item.example?.reading || '',
        en: en[item.id]?.example || '',
      },
      source: isLegacyOpenJlpt
        ? 'Kando Curriculum (pending JMdict normalization)'
        : `Kando ${level} Curriculum (JMdict/EDRDG aligned)`,
      license: 'CC BY-SA 4.0',
      sourceId: item.id,
      retrievedAt: SNAPSHOT_DATE,
    }))

  const used = new Set()
  const buckets = THEMED_SPECS.map(() => [])
  const targetPerUnit = Math.ceil(pool.length / THEMED_SPECS.length)

  // Pass 1: assign words to their best-matching themed unit up to targetPerUnit
  for (let idx = 0; idx < THEMED_SPECS.length; idx++) {
    const spec = THEMED_SPECS[idx]
    const bucket = buckets[idx]
    if (spec.match) {
      for (const w of pool) {
        if (used.has(w.id)) continue
        if (spec.match(w)) {
          bucket.push(w)
          used.add(w.id)
          if (bucket.length >= targetPerUnit) break
        }
      }
    }
    if (bucket.length < targetPerUnit && spec.keywords && spec.keywords.length > 0) {
      for (const w of pool) {
        if (used.has(w.id)) continue
        const hay = `${w.meaning} ${w.example.en}`.toLowerCase()
        if (spec.keywords.some((kw) => new RegExp(`\\b${kw}\\b`, 'i').test(hay))) {
          bucket.push(w)
          used.add(w.id)
          if (bucket.length >= targetPerUnit) break
        }
      }
    }
  }

  // Pass 2: distribute all remaining words evenly across units so 100% of the level's vocab is included
  let cursor = 0
  for (const w of pool) {
    if (used.has(w.id)) continue
    // Prefer filling units under targetPerUnit first, then round-robin
    let placed = false
    for (let step = 0; step < buckets.length; step++) {
      const idx = (cursor + step) % buckets.length
      if (buckets[idx].length < targetPerUnit) {
        buckets[idx].push(w)
        used.add(w.id)
        cursor = (idx + 1) % buckets.length
        placed = true
        break
      }
    }
    if (!placed) {
      buckets[cursor].push(w)
      used.add(w.id)
      cursor = (cursor + 1) % buckets.length
    }
  }

  const units = THEMED_SPECS.map((spec, idx) => {
    const picked = buckets[idx]
    const padded = String(spec.order).padStart(2, '0')
    return {
      id: `${lower}-u${padded}`,
      order: spec.order,
      level,
      levelAccuracy: 'approximate',
      title: spec.title,
      goal: spec.goal,
      estMinutes: spec.estMinutes,
      wordCount: picked.length,
      words: picked,
    }
  })

  return {
    version: '1.0.0',
    level,
    levelAccuracy: 'approximate',
    generatedAt: SNAPSHOT_DATE,
    license: 'CC BY-SA 4.0',
    unitCount: units.length,
    totalWords: units.reduce((acc, u) => acc + u.words.length, 0),
    units,
  }
}

export function generateVocabUnits() {
  const en = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/translations/en/vocabulary.json'), 'utf8'))
  const taPath = path.join(ROOT, 'content/translations/ta/vocabulary.json')
  const hiPath = path.join(ROOT, 'content/translations/hi/vocabulary.json')
  const shared = {
    en,
    ta: fs.existsSync(taPath) ? JSON.parse(fs.readFileSync(taPath, 'utf8')) : {},
    hi: fs.existsSync(hiPath) ? JSON.parse(fs.readFileSync(hiPath, 'utf8')) : {},
  }

  const byLevel = {}
  for (const level of LEVELS) {
    byLevel[level] = generateVocabUnitsForLevel(level, shared)
  }

  const creditsPayload = {
    version: '1.0.0',
    generatedAt: SNAPSHOT_DATE,
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    notes: 'Derived dictionary data is kept separate from Kando Japanese application source code. JLPT level tags are approximate.',
    sources: [
      {
        name: 'JMdict / EDRDG',
        role: 'Japanese lexical definitions and readings alignment',
        license: 'CC BY-SA 4.0 (EDRDG)',
        url: 'https://www.edrdg.org/edrdg/licence.html',
      },
      {
        name: 'Kando Japanese Editorial Corpus',
        role: 'Original unit titles, learning goals, and example sentences',
        license: 'CC BY-SA 4.0 (derived unit bundle)',
        needsNativeReview: ['ta', 'hi'],
      },
    ],
  }

  return {
    byLevel,
    unitsPayload: byLevel.N5,
    creditsPayload,
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  fs.mkdirSync(OUT_DIR, { recursive: true })
  const { byLevel, creditsPayload } = generateVocabUnits()
  for (const level of LEVELS) {
    const lower = level.toLowerCase()
    fs.writeFileSync(
      path.join(OUT_DIR, `${lower}_units.json`),
      JSON.stringify(byLevel[level], null, 2) + '\n',
      'utf8',
    )
    console.log(`Generated ${level}: ${byLevel[level].unitCount} units (${byLevel[level].totalWords} words)`)
  }
  fs.writeFileSync(path.join(OUT_DIR, 'CREDITS.json'), JSON.stringify(creditsPayload, null, 2) + '\n', 'utf8')
}
