import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')

const SNAPSHOT_DATE = '2026-12-12'
const OUT_DIR = path.join(ROOT, 'public/data/vocab/v1')

const UNIT_SPECS = [
  { id: 'n5-u01', order: 1, title: 'People & Pronouns', goal: 'Introduce yourself and refer to others naturally.', estMinutes: 5, match: (w) => w.pos === 'pronoun' },
  { id: 'n5-u02', order: 2, title: 'Daily Actions I', goal: 'Master core everyday verbs for eating, going, and seeing.', estMinutes: 6, match: (w) => w.pos.startsWith('verb') },
  { id: 'n5-u03', order: 3, title: 'Daily Actions II', goal: 'Expand your core action verbs for study and work.', estMinutes: 6, match: (w) => w.pos.startsWith('verb') },
  { id: 'n5-u04', order: 4, title: 'Polite Expressions', goal: 'Use essential greetings and everyday set phrases.', estMinutes: 5, match: (w) => w.pos === 'expression' },
  { id: 'n5-u05', order: 5, title: 'Describing Things', goal: 'Describe size, quality, and feelings with i-adjectives.', estMinutes: 6, match: (w) => w.pos === 'i-adjective' },
  { id: 'n5-u06', order: 6, title: 'Time & Degree Adverbs', goal: 'Add precision with common adverbs of time and degree.', estMinutes: 6, match: (w) => w.pos.includes('adverb') },
  { id: 'n5-u07', order: 7, title: 'Numbers & Counting', goal: 'Count items, people, and basic quantities.', estMinutes: 6, keywords: ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'hundred', 'thousand', 'number'] },
  { id: 'n5-u08', order: 8, title: 'Days & Calendar', goal: 'Talk about days, weeks, months, and years.', estMinutes: 6, keywords: ['day', 'week', 'month', 'year', 'today', 'tomorrow', 'yesterday', 'morning', 'night', 'evening', 'hour', 'minute', 'time'] },
  { id: 'n5-u09', order: 9, title: 'Family & Relationships', goal: 'Name family members and close relationships.', estMinutes: 6, keywords: ['mother', 'father', 'sister', 'brother', 'family', 'parent', 'child', 'friend', 'husband', 'wife', 'son', 'daughter'] },
  { id: 'n5-u10', order: 10, title: 'Food & Meals', goal: 'Order food and talk about everyday ingredients.', estMinutes: 6, keywords: ['food', 'meal', 'rice', 'bread', 'meat', 'fish', 'fruit', 'vegetable', 'egg', 'breakfast', 'lunch', 'dinner', 'dish'] },
  { id: 'n5-u11', order: 11, title: 'Drinks & Cafe', goal: 'Ask for water, tea, coffee, and cafe items.', estMinutes: 5, keywords: ['water', 'tea', 'coffee', 'milk', 'juice', 'beer', 'sake', 'cup', 'glass', 'sugar', 'salt'] },
  { id: 'n5-u12', order: 12, title: 'Home & Rooms', goal: 'Describe rooms, furniture, and things around the house.', estMinutes: 6, keywords: ['house', 'home', 'room', 'door', 'window', 'table', 'chair', 'bed', 'kitchen', 'bath', 'toilet', 'garden', 'key'] },
  { id: 'n5-u13', order: 13, title: 'School & Study', goal: 'Navigate classroom, books, and study vocabulary.', estMinutes: 6, keywords: ['school', 'student', 'teacher', 'class', 'book', 'pen', 'pencil', 'notebook', 'desk', 'dictionary', 'test', 'homework', 'university'] },
  { id: 'n5-u14', order: 14, title: 'Town & Places', goal: 'Find stations, shops, hospitals, and city landmarks.', estMinutes: 6, keywords: ['station', 'bank', 'hospital', 'post', 'shop', 'store', 'restaurant', 'park', 'library', 'hotel', 'city', 'town', 'street'] },
  { id: 'n5-u15', order: 15, title: 'Travel & Transport', goal: 'Get around by train, bus, car, and plane.', estMinutes: 6, keywords: ['train', 'bus', 'car', 'bicycle', 'plane', 'subway', 'taxi', 'ticket', 'map', 'trip', 'airport', 'road'] },
  { id: 'n5-u16', order: 16, title: 'Directions & Position', goal: 'Give and follow spatial directions accurately.', estMinutes: 5, keywords: ['left', 'right', 'front', 'back', 'inside', 'outside', 'near', 'far', 'north', 'south', 'east', 'west', 'side'] },
  { id: 'n5-u17', order: 17, title: 'Weather & Nature', goal: 'Talk about sky, rain, seasons, and natural scenery.', estMinutes: 6, keywords: ['rain', 'snow', 'wind', 'sun', 'sky', 'cloud', 'mountain', 'river', 'sea', 'tree', 'flower', 'spring', 'summer', 'autumn', 'winter', 'weather'] },
  { id: 'n5-u18', order: 18, title: 'Body & Health', goal: 'Name parts of the body and express how you feel.', estMinutes: 6, keywords: ['head', 'eye', 'ear', 'mouth', 'hand', 'foot', 'leg', 'arm', 'body', 'face', 'hair', 'medicine', 'illness'] },
  { id: 'n5-u19', order: 19, title: 'Clothing & Accessories', goal: 'Describe clothes, shoes, and personal items.', estMinutes: 5, keywords: ['clothes', 'shirt', 'coat', 'hat', 'shoe', 'glasses', 'bag', 'umbrella', 'watch', 'skirt', 'pants', 'sweater'] },
  { id: 'n5-u20', order: 20, title: 'Work & Professions', goal: 'Talk about jobs, offices, and daily work life.', estMinutes: 6, keywords: ['work', 'job', 'company', 'office', 'doctor', 'police', 'worker', 'letter', 'phone', 'computer', 'email'] },
  { id: 'n5-u21', order: 21, title: 'Hobbies & Free Time', goal: 'Share interests in music, movies, and sports.', estMinutes: 6, keywords: ['music', 'movie', 'song', 'sport', 'game', 'picture', 'photo', 'camera', 'radio', 'television', 'hobby', 'guitar'] },
  { id: 'n5-u22', order: 22, title: 'Shopping & Money', goal: 'Handle prices, money, and store purchases.', estMinutes: 5, keywords: ['money', 'yen', 'price', 'wallet', 'coin', 'card', 'gift', 'box', 'paper', 'stamp'] },
  { id: 'n5-u23', order: 23, title: 'Animals & Living Things', goal: 'Recognize common animals and pets.', estMinutes: 5, keywords: ['dog', 'cat', 'bird', 'horse', 'cow', 'animal', 'fish', 'insect'] },
  { id: 'n5-u24', order: 24, title: 'Core N5 Nouns Review', goal: 'Consolidate high-frequency everyday N5 nouns.', estMinutes: 6, keywords: [] },
]

export function generateVocabUnits() {
  const raw = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/vocabulary/n5.json'), 'utf8'))
  const en = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/translations/en/vocabulary.json'), 'utf8'))
  const taPath = path.join(ROOT, 'content/translations/ta/vocabulary.json')
  const hiPath = path.join(ROOT, 'content/translations/hi/vocabulary.json')
  const ta = fs.existsSync(taPath) ? JSON.parse(fs.readFileSync(taPath, 'utf8')) : {}
  const hi = fs.existsSync(hiPath) ? JSON.parse(fs.readFileSync(hiPath, 'utf8')) : {}

  const pool = raw
    .filter((item) => item && item.id && item.word && item.reading && en[item.id]?.meaning)
    .map((item) => ({
      id: item.id,
      word: item.word,
      reading: item.reading,
      romaji: item.romaji || '',
      pos: item.pos || 'noun',
      level: 'N5',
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
      source: 'Kando N5 Curriculum (JMdict/EDRDG aligned)',
      license: 'CC BY-SA 4.0',
      sourceId: item.id,
      retrievedAt: SNAPSHOT_DATE,
    }))

  const used = new Set()
  const units = []

  for (const spec of UNIT_SPECS) {
    const picked = []
    if (spec.match) {
      for (const w of pool) {
        if (used.has(w.id)) continue
        if (spec.match(w)) {
          picked.push(w)
          used.add(w.id)
          if (picked.length >= 10) break
        }
      }
    } else if (spec.keywords && spec.keywords.length > 0) {
      for (const w of pool) {
        if (used.has(w.id)) continue
        const hay = `${w.meaning} ${w.example.en}`.toLowerCase()
        if (spec.keywords.some((kw) => new RegExp(`\\b${kw}\\b`, 'i').test(hay))) {
          picked.push(w)
          used.add(w.id)
          if (picked.length >= 10) break
        }
      }
    }

    // Top up to 10 words from remaining pool if fewer than 8 matched
    if (picked.length < 8) {
      for (const w of pool) {
        if (used.has(w.id)) continue
        picked.push(w)
        used.add(w.id)
        if (picked.length >= 10) break
      }
    }

    units.push({
      id: spec.id,
      order: spec.order,
      level: 'N5',
      levelAccuracy: 'approximate',
      title: spec.title,
      goal: spec.goal,
      estMinutes: spec.estMinutes,
      wordCount: picked.length,
      words: picked,
    })
  }

  const unitsPayload = {
    version: '1.0.0',
    level: 'N5',
    levelAccuracy: 'approximate',
    generatedAt: SNAPSHOT_DATE,
    license: 'CC BY-SA 4.0',
    unitCount: units.length,
    totalWords: units.reduce((acc, u) => acc + u.words.length, 0),
    units,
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

  return { unitsPayload, creditsPayload }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  fs.mkdirSync(OUT_DIR, { recursive: true })
  const { unitsPayload, creditsPayload } = generateVocabUnits()
  fs.writeFileSync(path.join(OUT_DIR, 'n5_units.json'), JSON.stringify(unitsPayload, null, 2) + '\n', 'utf8')
  fs.writeFileSync(path.join(OUT_DIR, 'CREDITS.json'), JSON.stringify(creditsPayload, null, 2) + '\n', 'utf8')
  console.log(`Generated ${unitsPayload.unitCount} units (${unitsPayload.totalWords} words) in ${OUT_DIR}`)
}
